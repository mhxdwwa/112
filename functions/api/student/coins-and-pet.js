/**
 * POST /api/student/coins-and-pet — 原子操作：同时修改金币 + 宠物成长值
 * 用于喂食、玩耍、散步、逛街、旅游、复活等场景
 *
 * v340 数据一致性修复（解决“单人操作偶尔也回退”）：
 *   金币：改用 atomic_update_coins RPC（增量语义 + 行锁），不再 read-modify-write 写绝对值。
 *   成长：改用 atomic_adjust_pet RPC，传 growthDelta 增量，服务端以数据库当前值为基准
 *         累加并重算等级；客户端绝对只作“目标值”兜底换算。
 *   兼容：RPC 不存在时降级到旧的 PATCH 绝对值逻辑。
 *
 * Body 新增可选字段：
 *   growthDelta: number  —— 成长值增量（推荐）。传入后优先于 petUpdates[].updates.growth 绝对值。
 */
import { jsonResponse, handleOptions, checkEnv, sbSelectSingle, sbUpdate, sbRequest, genId, sbRpc } from '../../_utils.js';

// 阶段名称映射（与客户端 PET_CONFIG stages 保持一致）
const STAGE_NAMES = {
  1: '神秘宠物蛋', 2: '可爱幼体', 3: '成长伙伴', 4: '成熟伙伴',
  5: '完美精灵', 6: '传说神兽', 7: '远古守护', 8: '星辰之主', 9: '万物之神'
};

// 阶段升级所需成长值（与客户端 generateStageCurve 保持一致）
const STAGE_GROWTH = [
  { stage: 1, growthRequired: 0 },
  { stage: 2, growthRequired: 30 },
  { stage: 3, growthRequired: 90 },
  { stage: 4, growthRequired: 210 },
  { stage: 5, growthRequired: 410 },
  { stage: 6, growthRequired: 740 },
  { stage: 7, growthRequired: 1200 },
  { stage: 8, growthRequired: 1800 },
  { stage: 9, growthRequired: 2600 },
];

function calcLevelFromGrowth(growth) {
  let level = 1;
  for (let i = STAGE_GROWTH.length - 1; i >= 0; i--) {
    if (growth >= STAGE_GROWTH[i].growthRequired) {
      level = STAGE_GROWTH[i].stage;
      break;
    }
  }
  return level;
}

export const onRequestOptions = handleOptions;

export const onRequestPost = async ({ request, env }) => {
  const envErr = checkEnv(env);
  if (envErr) return envErr;

  const body = await request.json();
  const { studentId, coinDelta, petUpdates = [], checkBalance = false, actionType, details, classId, studentName, expDelta = 0, petId: logPetId, growthDelta = null, logId = genId(), timestamp, snapshot } = body;

  if (!studentId || coinDelta === undefined) {
    return jsonResponse({ error: 'Missing studentId or coinDelta' }, 400);
  }

  const allowedFields = ['growth', 'level', 'is_dead', 'last_feed_date', 'last_play_date', 'today_feed_count', 'today_play_count', 'penalty_streak', 'is_active', 'nickname'];

  // ============ 主路径：金币 + 成长都走原子 RPC ============
  try {
    // 1. 金币原子增量（含余额校验，返回权威 before/after）
    const coinRpc = await sbRpc(env, 'atomic_update_coins', {
      p_student_id: studentId,
      p_coin_delta: coinDelta,
      p_check_balance: checkBalance && coinDelta < 0,
    });
    if (!coinRpc.error && coinRpc.data && coinRpc.data.ok === true) {
      const beforeCoins = coinRpc.data.coinsBefore;
      const newCoins = coinRpc.data.coinsAfter;

      // 2. 宠物成长原子更新
      const petResults = [];
      const updatedPetData = {};
      let petUpdateFailed = false;
      for (const pu of petUpdates) {
        const filtered = {};
        for (const key of allowedFields) {
          if (pu.updates && pu.updates[key] !== undefined && key !== 'growth' && key !== 'level') {
            filtered[key] = pu.updates[key];
          }
        }
        // 显式增量：优先；否则把客户端目标 growth 换算成增量传给 RPC
        let delta = growthDelta;
        if (delta === null || delta === undefined) {
          if (pu.updates && pu.updates.growth !== undefined) {
            const curR = await sbSelectSingle(env, 'pets', `id=eq.${pu.petId}&select=growth`);
            const cur = curR.data && curR.data.length ? (curR.data[0].growth || 0) : 0;
            delta = Math.min(2600, Math.max(0, pu.updates.growth)) - cur;
          } else {
            delta = 0;
          }
        }
        if (pu.petId) {
          const adj = await sbRpc(env, 'atomic_adjust_pet', {
            p_pet_id: pu.petId,
            p_growth_delta: delta,
            p_fields: filtered,
          });
          const ok = !adj.error && adj.data && adj.data.ok === true;
          petResults.push({ petId: pu.petId, ok });
          if (!ok) {
            petUpdateFailed = true;
            console.error('[coins-and-pet] Pet update failed for petId:', pu.petId,
              adj.error || (adj.data && adj.data.error));
          } else {
            updatedPetData[pu.petId] = {
              growth: adj.data.growthAfter,
              level: adj.data.level,
              ...filtered,
            };
          }
        }
      }

      // 3. 写操作日志（失败不影响主操作）
      let finalLogId = null;
      if (classId) {
        finalLogId = logId;
        const row = {
          id: logId, class_id: classId, student_id: studentId,
          student_name: studentName || '', action_type: actionType || '',
          details: details || '', coin_delta: coinDelta, exp_delta: expDelta,
          pet_id: logPetId || null,
          snapshot: Object.assign({}, snapshot || {}, { coinsBefore: beforeCoins, coinsAfter: newCoins }),
          extra: null, full_snapshot: null, reverted: false,
          created_at: timestamp || new Date().toISOString(),
        };
        const insertR = await sbRequest(env, 'POST', 'operation_logs', {
          query: 'on_conflict=id', body: [row],
          prefer: 'return=minimal,resolution=merge-duplicates',
        });
        if (insertR.error) console.error('[coins-and-pet] Log INSERT failed:', insertR.error);
      }

      return jsonResponse({
        ok: true, coinsBefore: beforeCoins, coinsAfter: newCoins,
        petResults, petUpdateFailed, updatedData: updatedPetData,
        logId: finalLogId, engine: 'atomic-rpc',
      });
    }

    // 余额不足是明确业务错误，直接返回，不降级
    if (coinRpc.data && coinRpc.data.error === 'Insufficient balance') {
      return jsonResponse({
        error: 'Insufficient balance',
        currentCoins: coinRpc.data.currentCoins,
        required: coinRpc.data.required,
      }, 409);
    }

    console.warn('[coins-and-pet] atomic RPC unavailable, falling back:',
      coinRpc.error ? JSON.stringify(coinRpc.error) : (coinRpc.data && coinRpc.data.error));
  } catch (e) {
    console.warn('[coins-and-pet] RPC threw, falling back:', e && e.message);
  }

  // ============ 降级路径：旧逻辑 ============
  const stuR = await sbSelectSingle(env, 'students', `id=eq.${studentId}&select=coins`);
  if (stuR.error || !stuR.data || stuR.data.length === 0) {
    return jsonResponse({ error: 'Student not found' }, 404);
  }
  const beforeCoinsLegacy = stuR.data[0].coins || 0;
  if (checkBalance && coinDelta < 0 && beforeCoinsLegacy + coinDelta < 0) {
    return jsonResponse({ error: 'Insufficient balance', currentCoins: beforeCoinsLegacy, required: Math.abs(coinDelta) }, 409);
  }
  const newCoinsLegacy = Math.max(0, beforeCoinsLegacy + coinDelta);
  const coinUpdateR = await sbUpdate(env, 'students', { coins: newCoinsLegacy }, `id=eq.${studentId}`);
  if (coinUpdateR.error) {
    return jsonResponse({ error: 'Failed to update coins' }, 500);
  }

  const petResults = [];
  const updatedPetData = {};
  let petUpdateFailed = false;
  for (const pu of petUpdates) {
    const filtered = {};
    for (const key of allowedFields) {
      if (pu.updates && pu.updates[key] !== undefined) filtered[key] = pu.updates[key];
    }
    if (filtered.growth !== undefined) {
      filtered.growth = Math.min(2600, Math.max(0, filtered.growth));
      filtered.level = calcLevelFromGrowth(filtered.growth);
    }
    if (pu.petId && Object.keys(filtered).length > 0) {
      const petR = await sbUpdate(env, 'pets', filtered, `id=eq.${pu.petId}`);
      const ok = !petR.error;
      petResults.push({ petId: pu.petId, ok });
      if (!ok) petUpdateFailed = true;
      else updatedPetData[pu.petId] = { ...filtered };
    }
  }

  let logIdOut = null;
  if (classId) {
    const row = {
      id: logId, class_id: classId, student_id: studentId,
      student_name: studentName || '', action_type: actionType || '',
      details: details || '', coin_delta: coinDelta, exp_delta: expDelta,
      pet_id: logPetId || null,
      snapshot: Object.assign({}, snapshot || {}, { coinsBefore: beforeCoinsLegacy, coinsAfter: newCoinsLegacy }),
      extra: null, full_snapshot: null, reverted: false,
      created_at: timestamp || new Date().toISOString(),
    };
    const insertR = await sbRequest(env, 'POST', 'operation_logs', { query: 'on_conflict=id', body: [row], prefer: 'return=minimal,resolution=merge-duplicates' });
    if (insertR.error) console.error('[coins-and-pet] Log INSERT failed:', insertR.error);
    logIdOut = logId;
  }

  return jsonResponse({ ok: true, coinsBefore: beforeCoinsLegacy, coinsAfter: newCoinsLegacy, petResults, petUpdateFailed, updatedData: updatedPetData, logId: logIdOut, engine: 'legacy' });
};

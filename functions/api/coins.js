/**
 * POST /api/coins — 原子修改金币 + 记录操作日志
 *
 * Body: {
 *   studentId: number,
 *   delta: number,
 *   actionType: string,
 *   details: string,
 *   classId: number,
 *   studentName: string,
 *   expDelta: number,
 *   petId: number,
 *   checkBalance: boolean,
 * }
 */
import { jsonResponse, handleOptions, checkEnv, sbSelectSingle, sbUpdate, sbRequest, genId, sbRpc } from '../_utils.js';

// 阶段名称映射（与客户端 PET_CONFIG stages 保持一致）
const STAGE_NAMES = {
  1: '神秘宠物蛋', 2: '可爱幼体', 3: '成长伙伴', 4: '成熟伙伴',
  5: '完美精灵', 6: '传说神兽', 7: '远古守护', 8: '星辰之主', 9: '万物之神'
};

export const onRequestOptions = handleOptions;

export const onRequestPost = async ({ request, env }) => {
  const envErr = checkEnv(env);
  if (envErr) return envErr;

  const body = await request.json();
  const { studentId, delta, actionType, details, classId, studentName, expDelta = 0, petId = null, checkBalance = false, logId = genId(), timestamp } = body;

  if (!studentId || delta === undefined) {
    return jsonResponse({ error: 'Missing studentId or delta' }, 400);
  }

  let beforeCoins;
  let newCoins;

  // v340: 主路径 —— 原子增量 RPC，行锁 + 增量语义，杜绝并发覆盖
  try {
    const coinRpc = await sbRpc(env, 'atomic_update_coins', {
      p_student_id: studentId,
      p_coin_delta: delta,
      p_check_balance: checkBalance && delta < 0,
    });
    if (!coinRpc.error && coinRpc.data && coinRpc.data.ok === true) {
      beforeCoins = coinRpc.data.coinsBefore;
      newCoins = coinRpc.data.coinsAfter;
    } else if (coinRpc.data && coinRpc.data.error === 'Insufficient balance') {
      return jsonResponse({ error: 'Insufficient balance', currentCoins: coinRpc.data.currentCoins, required: Math.abs(delta) }, 409);
    } else {
      console.warn('[coins] atomic_update_coins unavailable, falling back:',
        coinRpc.error ? JSON.stringify(coinRpc.error) : (coinRpc.data && coinRpc.data.error));
    }
  } catch (e) {
    console.warn('[coins] RPC threw, falling back:', e && e.message);
  }

  // 降级路径：旧 read-modify-write
  if (beforeCoins === undefined) {
    const stuR = await sbSelectSingle(env, 'students', `id=eq.${studentId}&select=id,coins,xiandan`);
    if (stuR.error || !stuR.data || stuR.data.length === 0) {
      return jsonResponse({ error: 'Student not found' }, 404);
    }
    beforeCoins = stuR.data[0].coins || 0;
    if (checkBalance && delta < 0 && beforeCoins + delta < 0) {
      return jsonResponse({ error: 'Insufficient balance', currentCoins: beforeCoins, required: Math.abs(delta) }, 409);
    }
    newCoins = Math.max(0, beforeCoins + delta);
    const updateR = await sbUpdate(env, 'students', { coins: newCoins }, `id=eq.${studentId}`);
    if (updateR.error) {
      return jsonResponse({ error: 'Failed to update coins', details: updateR.error }, 500);
    }
  }

  // 4. 读取宠物快照（如果有 petId）
  let petSnapshot = null;
  if (petId) {
    const petR = await sbSelectSingle(env, 'pets', `id=eq.${petId}&select=id,name,nickname,level,growth,is_dead,penalty_streak`);
    if (petR.data && petR.data.length > 0) {
      const p = petR.data[0];
      petSnapshot = {
        petNick: p.nickname || p.name,
        petRealName: p.name,
        petLevel: p.level || 1,
        growthBefore: Math.max(0, (p.growth || 0) - (expDelta || 0)),
        growthAfter: p.growth || 0,
        isDead: p.is_dead || false,
        penaltyStreak: p.penalty_streak || 0,
        stageName: STAGE_NAMES[p.level || 1] || '阶段' + (p.level || 1)
      };
    }
  }

  // 5. v221: 写操作日志 — INSERT 到 operation_logs 独立表
  // v340: logId 已在请求解构时生成（幂等键），此处直接复用
  if (classId) {
    const snapshot = { coinsBefore: beforeCoins, coinsAfter: newCoins };
    if (petSnapshot) {
      Object.assign(snapshot, petSnapshot);
    }
    const row = {
      id: logId,
      class_id: classId,
      student_id: studentId,
      student_name: studentName || '',
      action_type: actionType || '',
      details: details || '',
      coin_delta: delta,
      exp_delta: expDelta,
      pet_id: petId,
      snapshot: snapshot,
      extra: null,
      full_snapshot: null,
      reverted: false,
      created_at: timestamp || new Date().toISOString()
    };

    // v340: 幂等写入，重试不产生重复日志
    const insertR = await sbRequest(env, 'POST', 'operation_logs', {
      query: 'on_conflict=id', body: [row],
      prefer: 'return=minimal,resolution=merge-duplicates',
    });
    if (insertR.error) {
      console.error('[coins] Log INSERT failed:', insertR.error);
      // 日志写入失败不影响金币操作结果
    }
  }

  return jsonResponse({ ok: true, coinsBefore: beforeCoins, coinsAfter: newCoins, delta, logId });
};

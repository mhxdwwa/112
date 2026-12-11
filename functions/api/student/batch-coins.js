/**
 * POST /api/student/batch-coins — 批量原子修改金币 + 仙丹 + 宠物 + 操作日志
 *
 * v340 数据一致性修复（彻底解决“人数多就回退/失败”）：
 *   旧实现：对每个学生串行发 1 次 RPC（金币）+ 1 次 PATCH（仙丹）+ N 次 PATCH（宠物），
 *           一个 40 人的班就是 80~150 个 subrequest，超过 Cloudflare Workers 限制后
 *           请求失败，前端把本地乐观更新全部回滚 → 表现为数据回退。
 *   新实现：整批下推到数据库单个事务函数 apply_batch_actions，一次 RPC 完成：
 *           - 行锁 FOR UPDATE + 增量语义，杜绝并发丢失更新
 *           - 成长值在服务端重算等级，客户端绝对值只作为“目标值”换算增量
 *           - 日志同事务写入、按 id 幂等
 *   SQL 未迁移时自动降级到旧的逐条逻辑（保持向后兼容）。
 *
 * Body: {
 *   classId: number,
 *   items: [{
 *     studentId: number, studentName: string,
 *     coinDelta: number, xiandanDelta: number,
 *     growthDelta: number|null,       // 显式增量；缺省则用 updates.growth 目标值
 *     actionType: string, details: string, expDelta: number,
 *     petId: number|null,
 *     petUpdates: [{ petId, updates: { growth, level, is_dead, penalty_streak, ... } }],
 *     logId: string, timestamp: string, snapshot: object,
 *     checkBalance: boolean,
 *   }],
 * }
 */
import { jsonResponse, handleOptions, checkEnv, sbSelectSingle, sbUpdate, sbRequest, genId, sbRpc } from '../../_utils.js';

const STAGE_NAMES = {
  1: '神秘宠物蛋', 2: '可爱幼体', 3: '成长伙伴', 4: '成熟伙伴',
  5: '完美精灵', 6: '传说神兽', 7: '远古守护', 8: '星辰之主', 9: '万物之神'
};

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
  const { classId, items } = body;

  if (!classId || !Array.isArray(items) || items.length === 0) {
    return jsonResponse({ error: 'Missing classId or empty items array' }, 400);
  }

  // 为缺少 logId / timestamp 的 item 补齐（幂等键），SQL 侧按 id 去重
  const normalized = items.map(it => ({
    ...it,
    logId: it.logId || genId(),
    timestamp: it.timestamp || new Date().toISOString(),
    xiandanDelta: it.xiandanDelta || 0,
  }));

  // ============ 主路径：一次 RPC 完成整批（单事务，无 subrequest 超限）============
  try {
    const rpc = await sbRpc(env, 'apply_batch_actions', {
      p_class_id: Number(classId),
      p_items: normalized,
    });

    const rpcOk = !rpc.error && rpc.data && rpc.data.ok === true;

    if (rpcOk) {
      // 把 RPC 返回的权威数组补齐字段，兼容旧前端读取
      const results = (rpc.data.results || []).map(r => {
        if (!r.ok) return r;
        const petResults = (r.petResults || []).map(pr => ({
          ...pr,
          ok: pr.ok !== false,
          updatedGrowth: pr.growthAfter,
          updatedLevel: pr.level,
        }));
        return { ...r, petResults };
      });
      return jsonResponse({
        ok: true,
        results,
        logCount: rpc.data.logCount || 0,
        successCount: rpc.data.successCount,
        failCount: rpc.data.failCount,
        failedStudents: results.filter(r => !r.ok).map(r => ({
          studentId: r.studentId, error: r.error || 'Failed',
        })),
        engine: 'atomic-rpc',
      });
    }

    // RPC 不存在或报错 -> 降级，保证功能可用
    console.warn('[batch-coins] apply_batch_actions unavailable, falling back. reason:',
      rpc.error ? JSON.stringify(rpc.error) : (rpc.data && rpc.data.error));
  } catch (e) {
    console.warn('[batch-coins] RPC call threw, falling back:', e && e.message);
  }

  // ============ 降级路径：旧逐条逻辑（SQL 未迁移时保证不中断服务）============
  return legacyBatch(env, classId, normalized);
};

async function legacyBatch(env, classId, items) {
  // 1. 一次性读取所有相关学生数据
  const studentIds = items.map(it => it.studentId).filter(Boolean);
  if (studentIds.length === 0) {
    return jsonResponse({ error: 'No valid studentIds' }, 400);
  }

  const stuR = await sbSelectSingle(
    env, 'students',
    `id=in.(${studentIds.join(',')})&select=id,coins,xiandan`
  );
  if (stuR.error || !stuR.data) {
    return jsonResponse({ error: 'Failed to read students', details: stuR.error }, 500);
  }
  const studentMap = {};
  stuR.data.forEach(s => { studentMap[s.id] = s; });

  // 2. 一次性读取所有相关宠物快照（用于日志）
  const allPetIds = [];
  items.forEach(it => {
    if (it.petId) allPetIds.push(it.petId);
    if (it.petUpdates) it.petUpdates.forEach(pu => { if (pu.petId) allPetIds.push(pu.petId); });
  });
  const uniquePetIds = [...new Set(allPetIds)];

  let petSnapMap = {};
  if (uniquePetIds.length > 0) {
    const petR = await sbSelectSingle(
      env, 'pets',
      `id=in.(${uniquePetIds.join(',')})&select=id,name,nickname,level,growth,is_dead,penalty_streak`
    );
    if (petR.data) {
      petR.data.forEach(p => { petSnapMap[p.id] = p; });
    }
  }

  // 3. 顺序处理每个学生
  const results = [];
  const newLogs = [];
  const failedStudents = [];

  for (const item of items) {
    const { studentId, studentName, coinDelta, actionType, details, expDelta = 0, petId = null, petUpdates = [], xiandanDelta = 0, logId = genId(), timestamp } = item;

    const student = studentMap[studentId];
    if (!student) {
      const errorMsg = 'Student not found';
      results.push({ studentId, ok: false, error: errorMsg });
      failedStudents.push({ studentId, studentName, error: errorMsg });
      continue;
    }

    const beforeXiandan = student.xiandan || 0;
    const beforeCoins = student.coins || 0;
    let actualBeforeCoins = beforeCoins;
    let actualAfterCoins = beforeCoins;

    if (coinDelta !== 0) {
      const rpcResult = await sbRpc(env, 'atomic_update_coins', {
        p_student_id: studentId,
        p_coin_delta: coinDelta,
        p_check_balance: false
      });
      if (rpcResult.error || !rpcResult.data || !rpcResult.data.ok) {
        const errorMsg = rpcResult.data?.error || 'Failed to update coins atomically';
        results.push({ studentId, ok: false, error: errorMsg });
        failedStudents.push({ studentId, studentName, error: errorMsg });
        continue;
      }
      actualBeforeCoins = rpcResult.data.coinsBefore;
      actualAfterCoins = rpcResult.data.coinsAfter;
    }

    const newXiandan = Math.max(0, beforeXiandan + xiandanDelta);
    if (xiandanDelta !== 0) {
      const xiandanUpdateR = await sbUpdate(env, 'students', { xiandan: newXiandan }, `id=eq.${studentId}`);
      if (xiandanUpdateR.error) {
        console.warn('[batch-coins] Failed to update xiandan for student', studentId);
      }
    }

    const petResults = [];
    const updatedData = {};
    const allowedFields = ['growth', 'level', 'is_dead', 'last_feed_date', 'last_play_date', 'today_feed_count', 'today_play_count', 'penalty_streak', 'is_active', 'nickname'];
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
        if (ok) updatedData[pu.petId] = { ...filtered };
      }
    }

    const snapshot = { coinsBefore: actualBeforeCoins, coinsAfter: actualAfterCoins };
    if (petId && petSnapMap[petId]) {
      const bp = petSnapMap[petId];
      const afterGrowth = petUpdates.find(pu => pu.petId == petId)?.updates?.growth;
      const afterLevel = petUpdates.find(pu => pu.petId == petId)?.updates?.level;
      snapshot.petNick = bp.nickname || bp.name;
      snapshot.petRealName = bp.name;
      snapshot.petLevel = afterLevel !== undefined ? afterLevel : (bp.level || 1);
      snapshot.growthBefore = Math.max(0, (bp.growth || 0));
      snapshot.growthAfter = afterGrowth !== undefined ? Math.min(2600, Math.max(0, afterGrowth)) : (bp.growth || 0);
      snapshot.isDead = petUpdates.find(pu => pu.petId == petId)?.updates?.is_dead ?? (bp.is_dead || false);
      snapshot.penaltyStreak = petUpdates.find(pu => pu.petId == petId)?.updates?.penalty_streak ?? (bp.penalty_streak || 0);
      snapshot.stageName = STAGE_NAMES[snapshot.petLevel] || '阶段' + snapshot.petLevel;
    }

    const log = {
      id: logId, timestamp: timestamp || new Date().toISOString(),
      classId, studentId, studentName: studentName || '',
      actionType: actionType || '', details: details || '',
      coinDelta, expDelta, petId: petId || null,
      snapshot, reverted: false,
    };
    newLogs.push(log);

    results.push({
      studentId, ok: true,
      coinsBefore: actualBeforeCoins, coinsAfter: actualAfterCoins,
      xiandanBefore: beforeXiandan, xiandanAfter: newXiandan,
      petResults, updatedData, logId: log.id,
    });
  }

  if (newLogs.length > 0) {
    const rows = newLogs.map(function (log) {
      return {
        id: log.id, class_id: log.classId, student_id: log.studentId,
        student_name: log.studentName || '', action_type: log.actionType || '',
        details: log.details || '', coin_delta: log.coinDelta, exp_delta: log.expDelta,
        pet_id: log.petId, snapshot: log.snapshot, extra: null,
        full_snapshot: null, reverted: false, created_at: log.timestamp,
      };
    });
    const insertR = await sbRequest(env, 'POST', 'operation_logs', {
      query: 'on_conflict=id', body: rows,
      prefer: 'return=minimal,resolution=merge-duplicates',
    });
    if (insertR.error) console.error('[batch-coins] Log INSERT failed:', insertR.error);
  }

  const successCount = results.filter(r => r.ok).length;
  const failCount = results.filter(r => !r.ok).length;
  if (failCount > 0) console.warn('[batch-coins] Partial failure:', successCount, 'success,', failCount, 'failed');

  return jsonResponse({
    ok: true, results, logCount: newLogs.length,
    successCount, failCount,
    failedStudents: failCount > 0 ? failedStudents : undefined,
    engine: 'legacy',
  });
}

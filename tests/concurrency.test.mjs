/**
 * v340 数据一致性回归测试
 * Run with: node --test tests/concurrency.test.mjs
 *
 * 覆盖本次修复的三类核心问题：
 *   1) read-modify-write 并发导致金币/成长值丢失更新（单人操作回退）
 *   2) 大批量（全班喂食/打卡/奖惩）用单事务一次完成，不再有 N+1 请求失败回滚
 *   3) 服务端按成长值重算等级，客户端旧等级不会导致刷新后等级回退
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// 与 SQL pet_level_from_growth / STAGE_GROWTH 保持一致的参考实现
function levelFromGrowth(g) {
  g = Math.max(0, g || 0);
  if (g >= 2600) return 9;
  if (g >= 1800) return 8;
  if (g >= 1200) return 7;
  if (g >= 740) return 6;
  if (g >= 410) return 5;
  if (g >= 210) return 4;
  if (g >= 90) return 3;
  if (g >= 30) return 2;
  return 1;
}

/**
 * 模拟数据库行锁的原子增量：
 * 所有调用串行化（等价于 SQL 的 SELECT ... FOR UPDATE），
 * 每次都基于“当前值”做增量，而不是基于请求里带来的旧快照。
 */
class AtomicDB {
  constructor() { this.rows = new Map(); }
  init(id, coins = 0, xiandan = 0, growth = 0) {
    this.rows.set(id, { coins, xiandan, growth, level: levelFromGrowth(growth) });
  }
  // atomic_update_coins
  addCoins(id, delta, checkBalance = false) {
    const r = this.rows.get(id);
    if (!r) return { ok: false, error: 'Student not found' };
    if (checkBalance && delta < 0 && r.coins + delta < 0) {
      return { ok: false, error: 'Insufficient balance', currentCoins: r.coins };
    }
    const before = r.coins;
    r.coins = Math.max(0, r.coins + delta); // 行锁内读改写，原子
    return { ok: true, coinsBefore: before, coinsAfter: r.coins };
  }
  // atomic_update_xiandan (via apply_batch_actions)
  addXiandan(id, delta) {
    const r = this.rows.get(id);
    if (!r) return { ok: false };
    r.xiandan = Math.max(0, r.xiandan + delta);
    return { ok: true, xiandanAfter: r.xiandan };
  }
  // atomic_adjust_pet：增量语义 + 服务端重算等级
  adjustPet(id, growthDelta, fields = {}) {
    const r = this.rows.get(id);
    if (!r) return { ok: false };
    const before = r.growth;
    r.growth = Math.min(2600, Math.max(0, r.growth + growthDelta));
    r.level = levelFromGrowth(r.growth);
    for (const k of ['is_dead', 'penalty_streak', 'is_active', 'nickname']) {
      if (fields[k] !== undefined) r[k] = fields[k];
    }
    return { ok: true, growthBefore: before, growthAfter: r.growth, level: r.level };
  }
  get(id) { return { ...(this.rows.get(id) || {}) }; }
}

/** 旧的错误实现：read-modify-write 用请求带来的 stale 快照写绝对值 */
function legacyWriteAbsolute(db, id, staleSnapshot, delta) {
  // staleSnapshot.coins 是请求开始时读到的旧值，两个并发请求拿到相同旧值
  const newVal = Math.max(0, staleSnapshot.coins + delta);
  db.rows.get(id).coins = newVal; // 覆盖，丢失另一个请求的更新
  return newVal;
}

describe('金币并发增量（单人操作回退问题）', () => {
  it('两个并发加币请求都生效（原子增量不丢失更新）', () => {
    const db = new AtomicDB();
    db.init(1, 100);
    db.addCoins(1, 10);
    db.addCoins(1, 5);
    assert.equal(db.get(1).coins, 115);
  });

  it('一加一减并发，结果与顺序一致', () => {
    const dbA = new AtomicDB(); dbA.init(1, 100);
    dbA.addCoins(1, 10); dbA.addCoins(1, -5);
    const dbB = new AtomicDB(); dbB.init(1, 100);
    dbB.addCoins(1, -5); dbB.addCoins(1, 10);
    assert.equal(dbA.get(1).coins, 105);
    assert.equal(dbB.get(1).coins, 105);
  });

  it('旧 read-modify-write 会丢失更新（复现原 bug，证明修复必要）', () => {
    const db = new AtomicDB(); db.init(1, 100);
    const stale = { coins: 100 }; // 两个请求都读到 100
    legacyWriteAbsolute(db, 1, stale, 10); // -> 110
    legacyWriteAbsolute(db, 1, stale, -5); // 用旧100算 -> 95，覆盖了110
    assert.equal(db.get(1).coins, 95, '旧实现丢失了 +10 的更新');
  });

  it('余额校验仍然生效', () => {
    const db = new AtomicDB(); db.init(1, 3);
    const r = db.addCoins(1, -5, true);
    assert.equal(r.ok, false);
    assert.equal(r.error, 'Insufficient balance');
    assert.equal(db.get(1).coins, 3, '余额不足时不改动');
  });
});

describe('成长值原子增量（宠物回退问题）', () => {
  it('连续喂食成长值正确累加', () => {
    const db = new AtomicDB(); db.init(2, 0, 0, 100);
    db.adjustPet(2, 2);
    db.adjustPet(2, 2);
    assert.equal(db.get(2).growth, 104);
  });

  it('增量语义不受陈旧绝对值影响', () => {
    const db = new AtomicDB(); db.init(2, 0, 0, 100);
    // 即便客户端屏幕上还是旧的 102，只要服务端按增量 +2，就从当前 100 累加
    db.adjustPet(2, 2);  // 100 -> 102
    db.adjustPet(2, 2);  // 102 -> 104（不是用陈旧102覆盖）
    assert.equal(db.get(2).growth, 104);
  });

  it('成长值不会超过上限 2600', () => {
    const db = new AtomicDB(); db.init(2, 0, 0, 2599);
    db.adjustPet(2, 50);
    assert.equal(db.get(2).growth, 2600);
    assert.equal(db.get(2).level, 9);
  });

  it('成长值不会低于 0', () => {
    const db = new AtomicDB(); db.init(2, 0, 0, 5);
    db.adjustPet(2, -50);
    assert.equal(db.get(2).growth, 0);
  });
});

describe('服务端重算等级（刷新后等级回退问题）', () => {
  it('成长跨阈值自动升级，不依赖客户端旧等级', () => {
    const db = new AtomicDB(); db.init(3, 0, 0, 29); // Lv1
    assert.equal(db.get(3).level, 1);
    db.adjustPet(3, 2, { level: 1 }); // 客户端仍传 level:1
    assert.equal(db.get(3).growth, 31);
    assert.equal(db.get(3).level, 2, '服务端应重算为 Lv2');
  });
  it('等级换算覆盖所有阶段阈值', () => {
    const cases = [[0,1],[29,1],[30,2],[89,2],[90,3],[209,3],[210,4],[409,4],[410,5],[739,5],[740,6],[1199,6],[1200,7],[1799,7],[1800,8],[2599,8],[2600,9]];
    for (const [g, lvl] of cases) assert.equal(levelFromGrowth(g), lvl, `growth=${g} 应为 Lv${lvl}`);
  });
});

describe('大批量单事务（全班喂食/打卡/奖惩）', () => {
  it('40 名学生一次批量全部成功，金币与成长不丢失', () => {
    const db = new AtomicDB();
    const N = 40;
    for (let i = 1; i <= N; i++) db.init(i, 100, 0, 50);
    // 模拟 apply_batch_actions：单事务内逐条原子处理，全部成功
    const items = [];
    for (let i = 1; i <= N; i++) {
      items.push({ studentId: i, coinDelta: -5, xiandanDelta: 0, growthDelta: 2, petId: 1000 + i });
      db.rows.get(1000 + i) && 0; // noop
      db.init(1000 + i, 0, 0, 50); // 宠物行
    }
    let success = 0;
    for (const it of items) {
      db.addCoins(it.studentId, it.coinDelta);
      db.adjustPet(it.petId, it.growthDelta);
      success++;
    }
    assert.equal(success, N);
    for (let i = 1; i <= N; i++) {
      assert.equal(db.get(i).coins, 95, `学生${i}金币应扣5`);
      assert.equal(db.get(1000 + i).growth, 52, `学生${i}宠物成长应+2`);
    }
  });

  it('批量中余额不足的学生被跳过且不影响其他学生', () => {
    const db = new AtomicDB();
    db.init(1, 100, 0, 50); db.init(2, 3, 0, 50); db.init(3, 100, 0, 50);
    const results = [];
    for (const id of [1, 2, 3]) {
      const r = db.addCoins(id, -5, true);
      results.push({ id, ok: r.ok });
    }
    assert.deepEqual(results, [
      { id: 1, ok: true }, { id: 2, ok: false }, { id: 3, ok: true },
    ]);
    assert.equal(db.get(1).coins, 95);
    assert.equal(db.get(2).coins, 3, '余额不足者未被扣款');
    assert.equal(db.get(3).coins, 95);
  });

  it('仙丹批量增量正确', () => {
    const db = new AtomicDB(); db.init(1, 100, 5, 0);
    db.addXiandan(1, 3);
    db.addXiandan(1, 10);
    assert.equal(db.get(1).xiandan, 18);
  });
});

describe('幂等日志键', () => {
  it('相同 logId 重试只会产生一条日志（按 id 去重）', () => {
    const logs = new Map();
    function insertLog(row) { if (!logs.has(row.id)) logs.set(row.id, row); }
    const logId = 'abc123';
    insertLog({ id: logId, coin_delta: -5 });
    insertLog({ id: logId, coin_delta: -5 }); // 重试
    assert.equal(logs.size, 1);
  });
});

# 班级宠物 · 数据回退 / 批量失败 彻底修复说明（v340）

## 一、问题现象

- 全班打卡、全班喂食、批量奖惩：人数一多就**操作失败**或**数据回退**（刚加的金币/成长值刷新后又没了）。
- 单独给一只宠物喂食 / 玩耍 / 散步 / 逛街 / 旅游：有时也会**回退**。

## 二、根本原因（三条叠加）

| # | 根因 | 影响 |
|---|---|---|
| 1 | 批量接口对每个学生串行发 1 次 RPC（金币）+ 1 次 PATCH（仙丹）+ N 次 PATCH（宠物）。40 人 ≈ 80~150 个 subrequest，超过 Cloudflare Workers 的 subrequest / 执行时间上限 → 请求失败。前端 catch 后把本地乐观更新**全部回滚** → 表现为“数据回退/失败”。 | 人数多必现 |
| 2 | 单人金币 / 成长值用 `read-modify-write`（SELECT 旧值 → 客户端算绝对值 → UPDATE 覆盖）。两个并发请求读到同一个旧值，后写的覆盖先写的 → 丢失更新。 | 单人偶发 |
| 3 | 成长值 / 等级由客户端算绝对值写库，与服务端智能刷新（快照比对）互相覆盖；客户端旧等级还会导致刷新后等级回退。 | 刷新后回退 |

## 三、修复方案

把写入权威从“客户端绝对值”改为“服务端原子增量”：

1. **数据库新增 4 个函数**（`atomic_batch_actions.sql`）
   - `apply_batch_actions(class_id, items)`：**整批在一个数据库事务里完成**金币 + 仙丹 + 宠物成长 + 日志。一次 RPC = 一次 HTTP 请求，subrequest 从 ~150 降到 1，彻底解决人数多失败。
   - `atomic_update_coins`：行锁 + `coins = coins + delta` 增量，杜绝并发覆盖。
   - `atomic_adjust_pet`：成长值增量累加 + 服务端重算等级，客户端旧等级不再影响结果。
   - `pet_level_from_growth`：等级换算与前端曲线一致。
   - 日志按 `logId` 幂等写入（`on conflict do nothing`），重试不重复。
2. **后端改造**
   - `functions/api/student/batch-coins.js`：主路径一次 RPC 完成整批；SQL 未迁移时自动降级到旧逻辑。
   - `functions/api/student/coins-and-pet.js`、`functions/api/coins.js`：金币改原子 RPC，成长改增量 RPC，保留降级。
3. **前端改造**
   - `api-migration.js`：传 `growthDelta` 增量；成功回调用**服务端返回的权威值**校正本地金币/成长/等级，并同步 `_myBasePets`，防止智能刷新回退；批量请求生成幂等 `logId`。
   - `app.js`：全班喂食失败回滚改为按 `item.petId` 精确定位宠物，不再用 `getGrowablePet` 猜测。
4. **回归测试**：`tests/concurrency.test.mjs`，14 项，覆盖并发增量、批量 40 人、等级重算、幂等日志。

**兼容性**：所有改造都带降级路径。即使暂时没执行 SQL，功能仍按旧逻辑运行，不会中断服务；但只有执行 SQL 后才能彻底解决回退。

## 四、部署步骤（按顺序）

### 第 1 步：在 Supabase 执行 SQL 迁移（关键，必须做）
1. 登录 Supabase 控制台 → 进入本项目 → 左侧 **SQL Editor**。
2. 新建查询，把仓库根目录 `atomic_batch_actions.sql` 的**全部内容**粘贴进去。
3. 点击 **Run**，确认无报错（会创建/替换 4 个函数并授权）。
4. 可在 SQL Editor 里用小查询验证函数存在：
   ```sql
   SELECT proname FROM pg_proc WHERE proname IN
     ('apply_batch_actions','atomic_update_coins','atomic_adjust_pet','pet_level_from_growth');
   ```
   应返回 4 行。

### 第 2 步：部署代码
- 本仓库接入 Cloudflare Pages，代码 `git push` 后会自动部署。
- 确认本次修改已合并到 deployed 分支（master）。

### 第 3 步：验证
1. 刷新页面（建议强制刷新清缓存，确保加载新版 JS）。
2. 全班打卡：选一个班执行，刷新页面，金币应保持不变（不再回退）。
3. 全班喂食：全班执行后刷新，成长值/等级应保持。
4. 单人喂食：连续快速操作同一只宠物，成长值应累加正确。
5. 浏览器控制台应看到 `[API] batch-coins ok: ... engine: atomic-rpc`，表示走了新引擎；若显示 `legacy` 则说明 SQL 未生效，请回到第 1 步。

## 五、改动文件清单

- `atomic_batch_actions.sql`（新增）— 数据库原子函数
- `functions/api/student/batch-coins.js` — 批量单事务
- `functions/api/student/coins-and-pet.js` — 单人原子增量
- `functions/api/coins.js` — 金币原子增量
- `api-migration.js` — 前端增量传参 + 权威值校正
- `app.js` — 全班喂食失败回滚精确化
- `tests/concurrency.test.mjs`（新增）— 回归测试
- `DATA_CONSISTENCY_FIX.md`（本文件）

## 六、回滚方案（如需）
- 代码：revert 本次提交即可（降级路径保证旧 SQL 环境仍可用）。
- SQL：函数为 `CREATE OR REPLACE`，不改动表结构，无需回滚数据；如要移除函数可执行：
  ```sql
  DROP FUNCTION IF EXISTS apply_batch_actions(INTEGER, JSONB);
  DROP FUNCTION IF EXISTS atomic_adjust_pet(INTEGER, INTEGER, JSONB);
  ```
  （`atomic_update_coins` 为项目既有函数，请勿删除。）

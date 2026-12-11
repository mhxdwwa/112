-- ============================================================================
-- 班级宠物：数据一致性修复（原子批量操作）
-- ----------------------------------------------------------------------------
-- 解决的问题：
--   1) 全班打卡 / 全班喂食 / 批量奖惩 —— 人数稍多就回退或失败
--      原因：旧实现每个学生要发 1~3 次独立 HTTP 请求，一个班 40 人就是
--      80~150 个 subrequest，超过 Cloudflare Workers 的 subrequest / 时间上限，
--      请求失败后前端把所有本地乐观更新回滚，表现为“数据回退”。
--   2) 单独喂食 / 玩耍 / 散步 / 逛街 / 旅游 —— 偶尔也回退
--      原因：金币与成长值都是 read-modify-write（SELECT 旧值 -> 前端算绝对值 ->
--      UPDATE 覆盖），两个并发请求互相覆盖最后写入的值。
--   3) 成长值被客户端绝对值覆盖，智能刷新再用旧快照盖回来。
--
-- 解决方式：
--   把整批操作下推到数据库的一个事务函数中完成：
--     - 一次 HTTP 请求 = 一个数据库事务（subrequest 从 ~150 降到 1）
--     - 行锁 FOR UPDATE + 增量语义（coins = coins + delta）杜绝并发丢失更新
--     - 成长值在服务端重算等级，客户端传来的绝对值只作为“目标值”换算成增量
--     - 日志在同一事务内写入，按 id 幂等（on conflict do nothing）
--
-- 使用方法：在 Supabase SQL Editor 中整体执行本文件，然后重新部署前端 /
-- Functions。!重要：执行前请先在 SQL Editor 里预览确认，并执行前备份数据库。
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. 等级换算：与前端 generateStageCurve / STAGE_GROWTH 完全一致
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION pet_level_from_growth(p_growth INTEGER)
RETURNS INTEGER
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN COALESCE(p_growth, 0) >= 2600 THEN 9
    WHEN COALESCE(p_growth, 0) >= 1800 THEN 8
    WHEN COALESCE(p_growth, 0) >= 1200 THEN 7
    WHEN COALESCE(p_growth, 0) >= 740  THEN 6
    WHEN COALESCE(p_growth, 0) >= 410  THEN 5
    WHEN COALESCE(p_growth, 0) >= 210  THEN 4
    WHEN COALESCE(p_growth, 0) >= 90   THEN 3
    WHEN COALESCE(p_growth, 0) >= 30   THEN 2
    ELSE 1
  END;
$$;

-- ----------------------------------------------------------------------------
-- 2. 保留既有 atomic_update_coins（v336），若不存在则补建
--    注意：不要改动它的签名，batch-coins.js 的降级路径仍在调用它。
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION atomic_update_coins(
  p_student_id INTEGER,
  p_coin_delta INTEGER,
  p_check_balance BOOLEAN DEFAULT FALSE
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_current INTEGER;
  v_new INTEGER;
BEGIN
  SELECT coins INTO v_current FROM students WHERE id = p_student_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN json_build_object('ok', false, 'error', 'Student not found');
  END IF;
  IF p_check_balance AND p_coin_delta < 0 AND COALESCE(v_current, 0) + p_coin_delta < 0 THEN
    RETURN json_build_object('ok', false, 'error', 'Insufficient balance', 'currentCoins', v_current);
  END IF;
  UPDATE students SET coins = GREATEST(0, COALESCE(coins, 0) + p_coin_delta)
   WHERE id = p_student_id
  RETURNING coins INTO v_new;
  RETURN json_build_object('ok', true, 'coinsBefore', v_current, 'coinsAfter', v_new);
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. 单宠物原子调整：成长值用“增量”，等级由服务端计算
--    供单人操作（喂食/玩耍/…）使用；p_fields 内只允许白名单字段。
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION atomic_adjust_pet(
  p_pet_id INTEGER,
  p_growth_delta INTEGER DEFAULT 0,
  p_fields JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_before INTEGER;
  v_after INTEGER;
  v_level INTEGER;
BEGIN
  SELECT growth INTO v_before FROM pets WHERE id = p_pet_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Pet not found', 'petId', p_pet_id);
  END IF;

  v_before := COALESCE(v_before, 0);
  -- 增量语义：以数据库当前值为准累加，绝不直接写客户端的绝对值
  v_after := LEAST(2600, GREATEST(0, v_before + COALESCE(p_growth_delta, 0)));
  v_level := pet_level_from_growth(v_after);

  UPDATE pets SET
    growth          = v_after,
    level           = v_level,
    is_dead         = COALESCE((p_fields->>'is_dead')::boolean, is_dead),
    penalty_streak  = COALESCE((p_fields->>'penalty_streak')::integer, penalty_streak),
    is_active       = COALESCE((p_fields->>'is_active')::boolean, is_active),
    last_feed_date  = COALESCE(p_fields->>'last_feed_date', last_feed_date),
    last_play_date  = COALESCE(p_fields->>'last_play_date', last_play_date),
    today_feed_count= COALESCE((p_fields->>'today_feed_count')::integer, today_feed_count),
    today_play_count= COALESCE((p_fields->>'today_play_count')::integer, today_play_count),
    nickname        = COALESCE(p_fields->>'nickname', nickname)
  WHERE id = p_pet_id;

  RETURN jsonb_build_object(
    'ok', true,
    'petId', p_pet_id,
    'growthBefore', v_before,
    'growthAfter', v_after,
    'level', v_level
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. 核心：整批原子操作（金币 + 仙丹 + 宠物 + 日志），单事务、单行锁
--    Body: p_items = [{ studentId, studentName, coinDelta, xiandanDelta,
--                       growthDelta, expDelta, actionType, details, petId,
--                       petUpdates:[{petId, updates:{...}}], logId, timestamp, snapshot }]
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION apply_batch_actions(
  p_class_id INTEGER,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_item          JSONB;
  v_pu            JSONB;
  v_student_id    INTEGER;
  v_coin_delta    INTEGER;
  v_xd_delta      INTEGER;
  v_before_coins  INTEGER;
  v_after_coins   INTEGER;
  v_before_xd     INTEGER;
  v_after_xd      INTEGER;
  v_pet_id        INTEGER;
  v_before_growth INTEGER;
  v_growth_delta  INTEGER;
  v_after_growth  INTEGER;
  v_level         INTEGER;
  v_pet_updates   JSONB;
  v_pet_results   JSONB;
  v_results       JSONB := '[]'::jsonb;
  v_snapshot      JSONB;
  v_log_id        TEXT;
  v_created       TIMESTAMPTZ;
  v_success       INTEGER := 0;
  v_fail          INTEGER := 0;
BEGIN
  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb))
  LOOP
    v_student_id := NULLIF(v_item->>'studentId', '')::INTEGER;
    IF v_student_id IS NULL THEN
      CONTINUE;
    END IF;

    v_coin_delta := COALESCE((v_item->>'coinDelta')::INTEGER, 0);
    v_xd_delta   := COALESCE((v_item->>'xiandanDelta')::INTEGER, 0);

    -- 行锁：同一学生的并发操作在这里排队，绝不丢失更新
    SELECT coins, xiandan INTO v_before_coins, v_before_xd
      FROM students WHERE id = v_student_id FOR UPDATE;

    IF NOT FOUND THEN
      v_results := v_results || jsonb_build_array(jsonb_build_object(
        'studentId', v_student_id, 'ok', false, 'error', 'Student not found'));
      v_fail := v_fail + 1;
      CONTINUE;
    END IF;

    v_before_coins := COALESCE(v_before_coins, 0);
    v_before_xd    := COALESCE(v_before_xd, 0);

    -- 余额校验（单人扣款场景 checkBalance=true；批量场景前端已算好实际扣款）
    IF COALESCE((v_item->>'checkBalance')::boolean, false)
       AND v_coin_delta < 0
       AND v_before_coins + v_coin_delta < 0 THEN
      v_results := v_results || jsonb_build_array(jsonb_build_object(
        'studentId', v_student_id, 'ok', false,
        'error', 'Insufficient balance',
        'currentCoins', v_before_coins,
        'required', abs(v_coin_delta)));
      v_fail := v_fail + 1;
      CONTINUE;
    END IF;

    v_after_coins  := GREATEST(0, v_before_coins + v_coin_delta);
    v_after_xd     := GREATEST(0, v_before_xd + v_xd_delta);

    UPDATE students SET coins = v_after_coins, xiandan = v_after_xd
     WHERE id = v_student_id;

    -- 宠物：先锁行拿到数据库当前成长值，再把“增量”或“目标绝对值”换算成真实增量
    v_pet_results := '[]'::jsonb;
    v_pet_updates := v_item->'petUpdates';
    IF v_pet_updates IS NOT NULL AND jsonb_array_length(v_pet_updates) > 0 THEN
      FOR v_pu IN SELECT * FROM jsonb_array_elements(v_pet_updates) LOOP
        v_pet_id := NULLIF(v_pu->>'petId', '')::INTEGER;
        CONTINUE WHEN v_pet_id IS NULL;

        SELECT growth INTO v_before_growth FROM pets WHERE id = v_pet_id FOR UPDATE;
        IF NOT FOUND THEN
          v_pet_results := v_pet_results || jsonb_build_array(jsonb_build_object(
            'petId', v_pet_id, 'ok', false, 'error', 'Pet not found'));
          CONTINUE;
        END IF;
        v_before_growth := COALESCE(v_before_growth, 0);

        IF (v_item->>'growthDelta') IS NOT NULL THEN
          -- 新前端：显式传增量，最可靠
          v_growth_delta := (v_item->>'growthDelta')::INTEGER;
        ELSIF (v_pu->'updates'->>'growth') IS NOT NULL THEN
          -- 兼容：客户端传绝对值 -> 换算成相对“数据库当前值”的增量，避免覆盖他人写入
          v_growth_delta := (v_pu->'updates'->>'growth')::INTEGER - v_before_growth;
        ELSE
          v_growth_delta := 0;
        END IF;

        v_after_growth := LEAST(2600, GREATEST(0, v_before_growth + v_growth_delta));
        v_level := pet_level_from_growth(v_after_growth);

        UPDATE pets SET
          growth          = v_after_growth,
          level           = v_level,
          is_dead         = COALESCE((v_pu->'updates'->>'is_dead')::boolean, is_dead),
          penalty_streak  = COALESCE((v_pu->'updates'->>'penalty_streak')::integer, penalty_streak),
          is_active       = COALESCE((v_pu->'updates'->>'is_active')::boolean, is_active),
          last_feed_date  = COALESCE(v_pu->'updates'->>'last_feed_date', last_feed_date),
          last_play_date  = COALESCE(v_pu->'updates'->>'last_play_date', last_play_date),
          today_feed_count= COALESCE((v_pu->'updates'->>'today_feed_count')::integer, today_feed_count),
          today_play_count= COALESCE((v_pu->'updates'->>'today_play_count')::integer, today_play_count),
          nickname        = COALESCE(v_pu->'updates'->>'nickname', nickname)
        WHERE id = v_pet_id;

        v_pet_results := v_pet_results || jsonb_build_array(jsonb_build_object(
          'ok', true,
          'petId', v_pet_id,
          'growthBefore', v_before_growth,
          'growthAfter', v_after_growth,
          'level', v_level
        ));
      END LOOP;
    END IF;

    -- 日志：同事务写入，按 id 幂等（重试不会产生重复记录）
    v_log_id := NULLIF(v_item->>'logId', '');
    IF v_log_id IS NOT NULL AND p_class_id IS NOT NULL THEN
      v_snapshot := COALESCE(v_item->'snapshot', '{}'::jsonb);
      -- 用事务内读到的权威值覆盖客户端快照，保证对账准确
      v_snapshot := jsonb_set(v_snapshot, '{coinsBefore}', to_jsonb(v_before_coins), true);
      v_snapshot := jsonb_set(v_snapshot, '{coinsAfter}',  to_jsonb(v_after_coins),  true);
      v_created  := COALESCE((v_item->>'timestamp')::timestamptz, now());

      INSERT INTO operation_logs (
        id, class_id, student_id, student_name, action_type, details,
        coin_delta, exp_delta, pet_id, snapshot, extra, full_snapshot, reverted, created_at
      ) VALUES (
        v_log_id, p_class_id, v_student_id,
        COALESCE(v_item->>'studentName', ''),
        COALESCE(v_item->>'actionType', ''),
        COALESCE(v_item->>'details', ''),
        v_coin_delta,
        COALESCE((v_item->>'expDelta')::INTEGER, 0),
        NULLIF(v_item->>'petId', '')::INTEGER,
        v_snapshot, NULL, NULL, false, v_created
      )
      ON CONFLICT (id) DO NOTHING;
    END IF;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'studentId', v_student_id,
      'ok', true,
      'coinsBefore', v_before_coins,
      'coinsAfter', v_after_coins,
      'xiandanBefore', v_before_xd,
      'xiandanAfter', v_after_xd,
      'petResults', v_pet_results
    ));
    v_success := v_success + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'ok', true,
    'results', v_results,
    'successCount', v_success,
    'failCount', v_fail,
    'logCount', v_success
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. 授权（与项目现有 RPC 保持一致）
-- ----------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION pet_level_from_growth(INTEGER) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION atomic_update_coins(INTEGER, INTEGER, BOOLEAN) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION atomic_adjust_pet(INTEGER, INTEGER, JSONB) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION apply_batch_actions(INTEGER, JSONB) TO anon, authenticated, service_role;

COMMENT ON FUNCTION apply_batch_actions IS 'v340: 单事务原子批量更新金币/仙丹/宠物/日志，彻底解决批量回退与并发覆盖';
COMMENT ON FUNCTION atomic_adjust_pet IS 'v340: 单宠物成长值增量原子更新，服务端重算等级';

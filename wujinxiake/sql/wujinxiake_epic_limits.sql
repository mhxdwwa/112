-- ===== 无尽侠客 · 史诗/传说全服限量（v78）=====
-- 在 Supabase SQL Editor 里执行本文件一次即可。
-- 客户端：js/13_drops.js 的 EPIC_LIMITS / enforceEpicLimit()

create table if not exists public.wujinxiake_epic_limits (
  eq_key     text primary key,          -- tier|slot|name
  cnt        integer not null default 0,
  cap        integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.wujinxiake_epic_limits enable row level security;

drop policy if exists "wjx epic limits read" on public.wujinxiake_epic_limits;
create policy "wjx epic limits read" on public.wujinxiake_epic_limits
  for select to anon, authenticated using (true);

grant select on public.wujinxiake_epic_limits to anon, authenticated;

-- 原子领取：达到 cap 后不再增加，返回该装备当前全服已产出数量
create or replace function public.wjx_claim_epic(p_key text, p_cap integer)
returns table (cnt integer)
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.wujinxiake_epic_limits (eq_key, cnt, cap)
  values (p_key, 1, p_cap)
  on conflict (eq_key) do update
    set cnt = least(p_cap, public.wujinxiake_epic_limits.cnt + 1),
        cap = greatest(public.wujinxiake_epic_limits.cap, p_cap),
        updated_at = now()
    where public.wujinxiake_epic_limits.cnt < p_cap;

  return query select e.cnt from public.wujinxiake_epic_limits e where e.eq_key = p_key;
end;
$$;

grant execute on function public.wjx_claim_epic(text, integer) to anon, authenticated;

-- 初始化示例（可选）：给她指定的极品装备设置更小的名额
-- insert into public.wujinxiake_epic_limits(eq_key, cap)
-- values ('mythic|weapon|九霄龙吟', 1) on conflict (eq_key) do nothing;

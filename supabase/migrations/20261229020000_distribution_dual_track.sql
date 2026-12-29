-- ============================================================
-- UNIO AROMA · 分销双轨（2026-12-29）
-- 联盟佣金（一层，真实销售计佣）+ 代理批发（拿货差价），账目分开、一单只一轨。
-- 合规红线：不做多级返利/下线提成（蓝图 §5.5）。
-- 安全：新表 RLS 管理员全量；推广员/批发客户仅自己（user_id=auth.uid()）；
--   anon 无任何表权限，仅可调 validate_promo_code / record_commission 两个
--   security definer RPC（函数内校验，不暴露台账）。
-- 执行：SQL Editor 整文件执行；未执行时前端优雅降级（推广码校验失败提示、
--   结账照常、佣金不落账），不阻断下单。
-- ============================================================

begin;

create table if not exists public.distribution_config (
  id int primary key default 1 check (id = 1),
  commission_rate numeric not null default 0.10,  -- 默认佣金率 10%（暂定，后台可改）
  freeze_days int not null default 14,            -- 佣金冻结天数（暂定）
  attribution_days int not null default 30,       -- 链接归因窗口天数
  updated_at timestamptz not null default now()
);
insert into public.distribution_config (id) values (1) on conflict (id) do nothing;

create table if not exists public.affiliates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  email text,
  user_id uuid,
  commission_rate numeric,  -- null=用全局默认
  status text not null default 'active' check (status in ('active','paused')),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.commissions (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique,
  affiliate_id uuid not null references public.affiliates(id),
  affiliate_code text not null,
  base_amount numeric not null,
  currency text not null default 'CNY',
  rate numeric not null,
  amount numeric not null,
  status text not null default 'pending'
    check (status in ('pending','frozen','withdrawable','paid','void')),
  self_purchase_flag boolean not null default false,
  frozen_until timestamptz,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wholesale_customers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  email text,
  user_id uuid,
  tier text not null default '普通代理',
  discount_rate numeric not null default 0.70,  -- 批发价=零售价×折扣率（暂定，后台可改）
  moq_qty int not null default 12,              -- 起订件数（暂定）
  moq_amount numeric not null default 0,        -- 起订金额（0=不限，暂定）
  status text not null default 'active' check (status in ('active','paused')),
  note text,
  created_at timestamptz not null default now()
);

-- 订单归因锁定列（一单只一轨：channel 决定走哪本账）
alter table public.orders
  add column if not exists channel text not null default 'retail',
  add column if not exists affiliate_code text,
  add column if not exists wholesale_code text,
  add column if not exists self_purchase_flag boolean not null default false;

-- ---------- RLS ----------
alter table public.distribution_config enable row level security;
alter table public.affiliates enable row level security;
alter table public.commissions enable row level security;
alter table public.wholesale_customers enable row level security;

revoke all on public.distribution_config, public.affiliates,
  public.commissions, public.wholesale_customers from anon;
grant select, insert, update, delete on public.distribution_config,
  public.affiliates, public.commissions, public.wholesale_customers to authenticated;

drop policy if exists dist_config_admin on public.distribution_config;
create policy dist_config_admin on public.distribution_config
  for all to authenticated using (public.is_unio_admin()) with check (public.is_unio_admin());

drop policy if exists affiliates_admin on public.affiliates;
create policy affiliates_admin on public.affiliates
  for all to authenticated using (public.is_unio_admin()) with check (public.is_unio_admin());
drop policy if exists affiliates_own on public.affiliates;
create policy affiliates_own on public.affiliates
  for select to authenticated using (user_id = auth.uid());

drop policy if exists commissions_admin on public.commissions;
create policy commissions_admin on public.commissions
  for all to authenticated using (public.is_unio_admin()) with check (public.is_unio_admin());
drop policy if exists commissions_own on public.commissions;
create policy commissions_own on public.commissions
  for select to authenticated using (
    affiliate_id in (select id from public.affiliates where user_id = auth.uid()));

drop policy if exists wholesale_admin on public.wholesale_customers;
create policy wholesale_admin on public.wholesale_customers
  for all to authenticated using (public.is_unio_admin()) with check (public.is_unio_admin());
drop policy if exists wholesale_own on public.wholesale_customers;
create policy wholesale_own on public.wholesale_customers
  for select to authenticated using (user_id = auth.uid());

-- ---------- 推广码校验（匿名可调，只回校验结果不回台账） ----------
create or replace function public.validate_promo_code(p_code text)
returns table (kind text, code text, discount_rate numeric, moq_qty int, moq_amount numeric)
language sql stable security definer set search_path = public as $$
  select 'affiliate', a.code, null::numeric, null::int, null::numeric
    from public.affiliates a
   where upper(a.code) = upper(trim(p_code)) and a.status = 'active'
  union all
  select 'wholesale', w.code, w.discount_rate, w.moq_qty, w.moq_amount
    from public.wholesale_customers w
   where upper(w.code) = upper(trim(p_code)) and w.status = 'active'
  limit 1;
$$;
revoke all on function public.validate_promo_code(text) from public;
grant execute on function public.validate_promo_code(text) to anon, authenticated;

-- ---------- 佣金落账（下单后调用；一单一条，批发单不计佣） ----------
create or replace function public.record_commission(p_order_id text, p_code text, p_buyer_contact text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_aff public.affiliates%rowtype;
  v_cfg public.distribution_config%rowtype;
  v_order record;
  v_rate numeric;
  v_self boolean;
begin
  select * into v_aff from public.affiliates
   where upper(code) = upper(trim(p_code)) and status = 'active';
  if not found then return 'no_affiliate'; end if;
  select id, total_price, currency, channel, wechat_id into v_order
    from public.orders where id = p_order_id;
  if not found then return 'no_order'; end if;
  if coalesce(v_order.channel, 'retail') = 'wholesale' then return 'wholesale_no_commission'; end if;
  select * into v_cfg from public.distribution_config where id = 1;
  v_rate := coalesce(v_aff.commission_rate, v_cfg.commission_rate, 0.10);
  v_self := v_aff.email is not null and length(trim(v_aff.email)) > 3
    and (lower(coalesce(p_buyer_contact,'')) like '%' || lower(trim(v_aff.email)) || '%'
      or lower(coalesce(v_order.wechat_id,'')) like '%' || lower(trim(v_aff.email)) || '%');
  insert into public.commissions
    (order_id, affiliate_id, affiliate_code, base_amount, currency, rate, amount,
     status, self_purchase_flag, frozen_until, note)
  values
    (p_order_id, v_aff.id, v_aff.code, coalesce(v_order.total_price,0),
     coalesce(v_order.currency,'CNY'), v_rate,
     round(coalesce(v_order.total_price,0) * v_rate, 2),
     case when v_self then 'void' else 'pending' end, v_self,
     now() + make_interval(days => coalesce(v_cfg.freeze_days,14)),
     case when v_self then '疑似自购（买家联系方式与推广员邮箱匹配），佣金作废待复核' else null end)
  on conflict (order_id) do nothing;
  update public.orders
     set channel = 'affiliate', affiliate_code = v_aff.code, self_purchase_flag = v_self
   where id = p_order_id;
  return case when v_self then 'self_purchase_flagged' else 'recorded' end;
end;
$$;
revoke all on function public.record_commission(text, text, text) from public;
grant execute on function public.record_commission(text, text, text) to anon, authenticated;

commit;
notify pgrst, 'reload schema';

-- 执行后探针：
--   select table_name from information_schema.tables where table_schema='public'
--     and table_name in ('distribution_config','affiliates','commissions','wholesale_customers'); → 4 行
--   select column_name from information_schema.columns where table_schema='public'
--     and table_name='orders' and column_name in ('channel','affiliate_code','wholesale_code','self_purchase_flag'); → 4 行
--   匿名 REST GET /rest/v1/commissions → 401/403；POST rpc/validate_promo_code → 200 []
-- 回滚：drop function validate_promo_code/record_commission；drop 4 表；
--   alter table orders drop channel/affiliate_code/wholesale_code/self_purchase_flag;

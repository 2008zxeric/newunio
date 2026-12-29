-- ============================================================
-- UNIO AROMA · 优惠券 + 单单利润（2026-12-29）
-- 券三类：满减 amount_off / 折扣 percent_off / 免邮 free_shipping；
-- 币种限定（USD 券只用于美国市场、CNY 券只用于中国市场，不跨币种）。
-- 防叠加：一单限用一张；不可与批发价叠加（前端明示+服务端核销记录）；
--   可与联盟推广码同用，佣金按优惠后实付计（record_commission 读 total_price）。
-- 安全：coupons/coupon_redemptions/order_profit_config RLS 管理员全量；
--   anon 无表权限，仅可调 validate_coupon / redeem_coupon 两个
--   security definer RPC（只回校验/核销结果，不暴露券库与台账）。
-- 执行：SQL Editor 整文件执行；未执行时前端优雅降级（填券提示未开通、
--   结账照常、利润卡按估算口径展示），不阻断下单。
-- ============================================================

begin;

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  kind text not null check (kind in ('amount_off','percent_off','free_shipping')),
  currency text not null check (currency in ('USD','CNY')),
  value numeric not null default 0,        -- amount_off=减免额；percent_off=折扣百分比(10=9折)；free_shipping=0
  min_amount numeric not null default 0,   -- 使用门槛（券币种，商品额）
  max_discount numeric,                    -- percent_off 封顶（null=不封顶）
  starts_at timestamptz,
  ends_at timestamptz,
  usage_limit int,                         -- 总用量上限（null=不限）
  per_user_limit int not null default 1,   -- 每人限次（按买家联系方式计）
  used_count int not null default 0,
  status text not null default 'active' check (status in ('active','paused')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons(id),
  coupon_code text not null,
  order_id text not null unique,           -- 一单一券，幂等
  buyer_contact text,
  currency text not null,
  discount_amount numeric not null default 0,  -- 商品抵扣（订单币种）
  shipping_saved numeric not null default 0,   -- 免邮券省下运费（订单币种）
  status text not null default 'applied'
    check (status in ('applied','void','over_limit')),
  note text,
  created_at timestamptz not null default now()
);

-- 单单利润估算配置（暂定值，后台可改；利润卡明示估算口径）
create table if not exists public.order_profit_config (
  id int primary key default 1 check (id = 1),
  paypal_fee_rate numeric not null default 0.044,   -- PayPal 费率估算 4.4%（暂定）
  paypal_fee_fixed_usd numeric not null default 0.30, -- PayPal 固定费估算 $0.30/单（暂定）
  fx_usd_cny numeric not null default 7.2,          -- 成本折算汇率（暂定，与前台 CNY_PER_USD 一致）
  ship_cost_usd numeric not null default 12,        -- 美国单实际运费成本估算（暂定，未满门槛向买家收 $12）
  ship_cost_cny numeric not null default 86,        -- 中国单实际运费成本估算（暂定，与暂定运费一致）
  updated_at timestamptz not null default now()
);
insert into public.order_profit_config (id) values (1) on conflict (id) do nothing;

-- 订单利润/优惠快照列（下单锁定，事后改价/改券不影响本单）
alter table public.orders
  add column if not exists coupon_code text,
  add column if not exists coupon_discount numeric not null default 0,  -- 订单币种
  add column if not exists shipping_fee numeric,                        -- 向买家收的运费（订单币种）
  add column if not exists revenue_amount numeric,                      -- 实收总额（订单币种，含运费）
  add column if not exists refund_amount numeric not null default 0;    -- 退款（订单币种，后台登记）

-- ---------- RLS ----------
alter table public.coupons enable row level security;
alter table public.coupon_redemptions enable row level security;
alter table public.order_profit_config enable row level security;

revoke all on public.coupons, public.coupon_redemptions, public.order_profit_config from anon;
grant select, insert, update, delete
  on public.coupons, public.coupon_redemptions, public.order_profit_config to authenticated;

drop policy if exists coupons_admin on public.coupons;
create policy coupons_admin on public.coupons
  for all to authenticated using (public.is_unio_admin()) with check (public.is_unio_admin());
drop policy if exists coupon_redemptions_admin on public.coupon_redemptions;
create policy coupon_redemptions_admin on public.coupon_redemptions
  for all to authenticated using (public.is_unio_admin()) with check (public.is_unio_admin());
drop policy if exists order_profit_config_admin on public.order_profit_config;
create policy order_profit_config_admin on public.order_profit_config
  for all to authenticated using (public.is_unio_admin()) with check (public.is_unio_admin());

-- ---------- 券校验（匿名可调，只回结果不回券库） ----------
-- p_subtotal=商品额（券币种）；p_contact 可空（PayPal 付款前不知邮箱，
-- 每人限次在核销时再强制，超限标记 over_limit 待后台复核，不阻断已付款单）。
create or replace function public.validate_coupon(
  p_code text, p_currency text, p_subtotal numeric, p_contact text default null)
returns table (ok boolean, reason text, code text, kind text, currency text,
               discount_amount numeric, free_shipping boolean, min_amount numeric, value numeric)
language plpgsql stable security definer set search_path = public as $$
declare
  v public.coupons%rowtype;
  v_discount numeric := 0;
  v_used_by int := 0;
begin
  select * into v from public.coupons
   where upper(code) = upper(trim(coalesce(p_code,''))) and status = 'active';
  if not found then
    return query select false, 'not_found', null::text, null::text, null::text, 0::numeric, false, 0::numeric, 0::numeric; return;
  end if;
  if v.currency <> upper(trim(coalesce(p_currency,''))) then
    return query select false, 'currency_mismatch', v.code, v.kind, v.currency, 0::numeric, false, v.min_amount, v.value; return;
  end if;
  if v.starts_at is not null and now() < v.starts_at then
    return query select false, 'not_started', v.code, v.kind, v.currency, 0::numeric, false, v.min_amount, v.value; return;
  end if;
  if v.ends_at is not null and now() > v.ends_at then
    return query select false, 'expired', v.code, v.kind, v.currency, 0::numeric, false, v.min_amount, v.value; return;
  end if;
  if coalesce(p_subtotal,0) < v.min_amount then
    return query select false, 'below_min', v.code, v.kind, v.currency, 0::numeric, false, v.min_amount, v.value; return;
  end if;
  if v.usage_limit is not null and v.used_count >= v.usage_limit then
    return query select false, 'usage_exhausted', v.code, v.kind, v.currency, 0::numeric, false, v.min_amount, v.value; return;
  end if;
  if p_contact is not null and length(trim(p_contact)) > 2 and v.per_user_limit is not null then
    select count(*) into v_used_by from public.coupon_redemptions r
     where r.coupon_id = v.id and r.status = 'applied'
       and lower(trim(coalesce(r.buyer_contact,''))) = lower(trim(p_contact));
    if v_used_by >= v.per_user_limit then
      return query select false, 'per_user_limit', v.code, v.kind, v.currency, 0::numeric, false, v.min_amount, v.value; return;
    end if;
  end if;
  if v.kind = 'amount_off' then
    v_discount := least(v.value, coalesce(p_subtotal,0));
  elsif v.kind = 'percent_off' then
    v_discount := round(coalesce(p_subtotal,0) * least(greatest(v.value,0),100) / 100, 2);
    if v.max_discount is not null then v_discount := least(v_discount, v.max_discount); end if;
  end if;
  return query select true, 'ok', v.code, v.kind, v.currency,
    v_discount, (v.kind = 'free_shipping'), v.min_amount, v.value;
end;
$$;
revoke all on function public.validate_coupon(text, text, numeric, text) from public;
grant execute on function public.validate_coupon(text, text, numeric, text) to anon, authenticated;

-- ---------- 核销落账（下单后调用；一单一券幂等，服务端复算抵扣） ----------
create or replace function public.redeem_coupon(
  p_code text, p_order_id text, p_contact text, p_currency text,
  p_subtotal numeric, p_shipping_saved numeric default 0)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v public.coupons%rowtype;
  v_check record;
  v_used_by int := 0;
  v_status text := 'applied';
begin
  if exists (select 1 from public.coupon_redemptions where order_id = p_order_id) then
    return 'already_redeemed';
  end if;
  select * into v_check from public.validate_coupon(p_code, p_currency, p_subtotal, null);
  if not v_check.ok then return 'invalid:' || v_check.reason; end if;
  select * into v from public.coupons where upper(code) = upper(trim(p_code));
  if p_contact is not null and length(trim(p_contact)) > 2 and v.per_user_limit is not null then
    select count(*) into v_used_by from public.coupon_redemptions r
     where r.coupon_id = v.id and r.status = 'applied'
       and lower(trim(coalesce(r.buyer_contact,''))) = lower(trim(p_contact));
    if v_used_by >= v.per_user_limit then v_status := 'over_limit'; end if;
  end if;
  insert into public.coupon_redemptions
    (coupon_id, coupon_code, order_id, buyer_contact, currency,
     discount_amount, shipping_saved, status, note)
  values
    (v.id, v.code, p_order_id, p_contact, v.currency,
     v_check.discount_amount, coalesce(p_shipping_saved,0), v_status,
     case when v_status = 'over_limit' then '超出每人限次，待后台复核（订单已付款不自动取消）' else null end)
  on conflict (order_id) do nothing;
  if v_status = 'applied' then
    update public.coupons set used_count = used_count + 1, updated_at = now() where id = v.id;
  end if;
  update public.orders
     set coupon_code = v.code, coupon_discount = v_check.discount_amount
   where id = p_order_id;
  return v_status;
end;
$$;
revoke all on function public.redeem_coupon(text, text, text, text, numeric, numeric) from public;
grant execute on function public.redeem_coupon(text, text, text, text, numeric, numeric) to anon, authenticated;

commit;
notify pgrst, 'reload schema';

-- 执行后探针：
--   select table_name from information_schema.tables where table_schema='public'
--     and table_name in ('coupons','coupon_redemptions','order_profit_config'); → 3 行
--   select column_name from information_schema.columns where table_schema='public'
--     and table_name='orders' and column_name in
--     ('coupon_code','coupon_discount','shipping_fee','revenue_amount','refund_amount'); → 5 行
--   匿名 REST GET /rest/v1/coupons → 401/403；GET /rest/v1/coupon_redemptions → 401/403
--   POST rpc/validate_coupon {p_code:'NOPE',p_currency:'USD',p_subtotal:100} → 200 [{ok:false,reason:'not_found'}]
-- 回滚：drop function validate_coupon/redeem_coupon；drop 3 表；
--   alter table orders drop coupon_code/coupon_discount/shipping_fee/revenue_amount/refund_amount;

-- ============================================================
-- UNIO AROMA · 支付核销 + 合规 + 税务预留（2026-12-29，入仓由父代理执行）
--
-- 背景：PayPal 收款此前只写 orders.note，后台点核销即放行，无支付状态机、
--   无金额/币种对账、无异常队列。无 PayPal secret 不硬接 webhook，
--   本文件补结构化支付字段供手动核销强化落库；secret 配置后 webhook
--   服务端核验写同一组字段（payment_status/paid_amount/verified_at）。
-- 税务：tax_amount/tax_rate/dest_country 只记录不计算申报
--   （EU VAT/IOSS、UK VAT 注册申报需税务专业人士确认）。
-- 安全：只加列；新列不给 anon 任何权限；authenticated 沿用 orders 既有 RLS
--   （管理员全量、会员仅自己订单），本文件不改策略。
-- 执行：SQL Editor 整文件执行；未执行时前端降级（note 解析对账、
--   核销结论追加 note 留痕、税务登记提示待 migration），不阻断履约。
-- ============================================================

begin;

alter table public.orders
  add column if not exists payment_status text
    check (payment_status in ('unpaid','pending_verify','verified','partial','disputed','refunded','failed')),
  add column if not exists payment_channel text,
  add column if not exists payment_ref text,
  add column if not exists paid_amount numeric,
  add column if not exists paid_currency text check (paid_currency in ('USD','CNY')),
  add column if not exists verified_at timestamptz,
  add column if not exists verified_by text,
  add column if not exists dispute_status text,
  add column if not exists tax_amount numeric,
  add column if not exists tax_rate numeric,
  add column if not exists dest_country text;

comment on column public.orders.payment_status is '支付状态机：unpaid/pending_verify/verified/partial/disputed/refunded/failed，与履约 status 分离';
comment on column public.orders.payment_channel is '支付通道 paypal/offline/wechat/alipay/stripe（后三者未开通占位）';
comment on column public.orders.payment_ref is '交易单号（PayPal 订单号/流水号），对账与争议举证用';
comment on column public.orders.paid_amount is '实收金额（核销登记，订单币种口径见 paid_currency）';
comment on column public.orders.paid_currency is '实收币种 USD/CNY，与订单锁定 currency 对账';
comment on column public.orders.verified_at is '核销时间（手动核销或未来 webhook 服务端核验）';
comment on column public.orders.verified_by is '核销操作人（webhook 接入后记 paypal-webhook）';
comment on column public.orders.dispute_status is '争议状态 open/won/lost/closed，未争议为空';
comment on column public.orders.tax_amount is '税额记录（只记录不计算申报）';
comment on column public.orders.tax_rate is '税率%记录（只记录不计算申报）';
comment on column public.orders.dest_country is '目的地国家（税务记录/未来申报对账）';

revoke all (payment_status, payment_channel, payment_ref, paid_amount, paid_currency,
            verified_at, verified_by, dispute_status, tax_amount, tax_rate, dest_country)
  on public.orders from anon;

-- 重复交易单号快速排查（同号多单=疑似串单，后台对账标红同口径）
create index if not exists orders_payment_ref_idx
  on public.orders (payment_ref) where payment_ref is not null;

commit;

notify pgrst, 'reload schema';

-- 执行后探针：
--   select column_name from information_schema.columns
--    where table_schema='public' and table_name='orders'
--      and column_name in ('payment_status','payment_channel','payment_ref','paid_amount',
--        'paid_currency','verified_at','verified_by','dispute_status',
--        'tax_amount','tax_rate','dest_country');
--   → 11 行
--   select indexname from pg_indexes where tablename='orders' and indexname='orders_payment_ref_idx';
--   → 1 行
--   后台待核销队列手动核销一单 → orders.payment_status='verified' 且 verified_at 有值
-- 回滚：
--   drop index if exists public.orders_payment_ref_idx;
--   alter table public.orders
--     drop column if exists payment_status, drop column if exists payment_channel,
--     drop column if exists payment_ref, drop column if exists paid_amount,
--     drop column if exists paid_currency, drop column if exists verified_at,
--     drop column if exists verified_by, drop column if exists dispute_status,
--     drop column if exists tax_amount, drop column if exists tax_rate,
--     drop column if exists dest_country;

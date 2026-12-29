-- ============================================================
-- UNIO AROMA · UX-4 订单结构化字段（2026-12-29，入仓不自动执行）
--
-- 背景：订单地址/邮箱/币种/PayPal 单号此前塞在 note 文本里，
--   承运商与发货时间无处落库。UX-4 前台已做 note 解析过渡展示，
--   本文件补齐结构化列，执行后发货确认流的承运商/发货时间正式落库。
-- 安全：新列不给 anon 任何权限；authenticated 沿用 orders 既有 RLS
--   （管理员全量、会员仅自己订单），本文件不改策略。
-- 执行：SQL Editor 整文件执行；未执行时前端自动降级
--   （承运商仅随发货邮件发送，状态/运单号照常落库）。
-- ============================================================

begin;

alter table public.orders
  add column if not exists carrier text,
  add column if not exists buyer_email text,
  add column if not exists currency text,
  add column if not exists shipping_address text,
  add column if not exists recipient_name text,
  add column if not exists shipped_at timestamptz;

comment on column public.orders.carrier is '承运商（UX-4 发货确认流写入）';
comment on column public.orders.buyer_email is '买家邮箱（发货通知）';
comment on column public.orders.currency is '订单结算币种 USD/CNY，结账时锁定';
comment on column public.orders.shipping_address is '结构化收货地址';
comment on column public.orders.recipient_name is '收货人姓名';
comment on column public.orders.shipped_at is '发货时间';

revoke all (carrier, buyer_email, currency, shipping_address, recipient_name, shipped_at)
  on public.orders from anon;

commit;

notify pgrst, 'reload schema';

-- 执行后探针：
--   select column_name from information_schema.columns
--    where table_schema='public' and table_name='orders'
--      and column_name in ('carrier','buyer_email','currency','shipping_address','recipient_name','shipped_at');
--   → 6 行
--   管理员后台发货一单 → orders.carrier / shipped_at 有值
-- 回滚：
--   alter table public.orders drop column if exists carrier,
--     drop column if exists buyer_email, drop column if exists currency,
--     drop column if exists shipping_address, drop column if exists recipient_name,
--     drop column if exists shipped_at;

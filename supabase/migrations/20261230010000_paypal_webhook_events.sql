-- ============================================================
-- UNIO AROMA · PayPal webhook 事件幂等表（2026-12-30）
-- /api/paypal/webhook 验签后先 claim event_id，重复投递直接跳过。
-- 安全：RLS 管理员只读；anon/authenticated 无写权限，服务端 service role 写入。
-- 未执行时 webhook 降级为订单状态层幂等，不阻断处理。
-- ============================================================
begin;
create table if not exists public.paypal_webhook_events (
  event_id text primary key,
  event_type text not null,
  resource_id text,
  created_at timestamptz not null default now()
);
alter table public.paypal_webhook_events enable row level security;
revoke all on public.paypal_webhook_events from anon;
grant select on public.paypal_webhook_events to authenticated;
drop policy if exists paypal_events_admin_read on public.paypal_webhook_events;
create policy paypal_events_admin_read on public.paypal_webhook_events
  for select to authenticated using (public.is_unio_admin());
commit;
notify pgrst, 'reload schema';
-- 探针：select table_name from information_schema.tables where table_schema='public'
--   and table_name='paypal_webhook_events'; → 1 行
-- 回滚：drop table if exists public.paypal_webhook_events;

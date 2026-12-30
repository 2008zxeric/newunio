-- ============================================================
-- UNIO AROMA · PayPal webhook claim 状态机（2026-12-30 审计修复）
-- claim(pending) → 处理成功 done；失败/未匹配释放可重投。
-- 未执行时 webhook 代码自动降级旧表结构（插入+失败删行释放）。
-- ============================================================
begin;
alter table public.paypal_webhook_events
  add column if not exists status text not null default 'done'
    check (status in ('pending','done')),
  add column if not exists attempts int not null default 1,
  add column if not exists last_error text,
  add column if not exists updated_at timestamptz not null default now();
commit;
notify pgrst, 'reload schema';
-- 探针：select column_name from information_schema.columns
--   where table_schema='public' and table_name='paypal_webhook_events'
--     and column_name in ('status','attempts','last_error','updated_at'); → 4 行
-- 回滚：alter table public.paypal_webhook_events
--   drop column if exists status, drop column if exists attempts,
--   drop column if exists last_error, drop column if exists updated_at;

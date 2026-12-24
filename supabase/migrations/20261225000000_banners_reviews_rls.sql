-- ============================================================
-- UNIO AROMA · P0 安全整改：banners / reviews RLS 策略
-- 背景：前端曾硬编码 service_role 密钥绕过 RLS 做评价审核与海报位
--       写入（2026-12-25 移除，见 PR fix/remove-service-role-from-frontend）。
--       本文件给这两张表补上正式策略，替代特权客户端。
--
-- ⚠️ 执行顺序（写死，勿乱序）：
--   1. 新前端代码（无 service_role）合并并部署上线；
--   2. 确认每位管理员都有 Supabase Auth 账号（邮箱 用户名@unioaroma.com）
--      并能以 Auth 方式登录后台（旧 password_hash 兜底登录不带 JWT，
--      执行本文件后将无法写入这两张表）；
--   3. 立即在 Supabase 后台轮换旧 service_role 密钥（旧值已公开，
--      轮换前任何人仍可绕过一切策略）；
--   4. 在 Supabase SQL Editor 执行本文件；
--   5. 按文件末尾探针验证。
-- 本文件只覆盖 banners/reviews 两表；其余表的全量 RLS 见
-- security/2026-09-30_stage2_target_rls.sql（另行排期执行）。
-- ============================================================

begin;

-- ---------- banners：匿名只读启用中的图片位，登录管理员全权 ----------
alter table public.banners enable row level security;

drop policy if exists banners_public_read on public.banners;
create policy banners_public_read on public.banners
  for select to anon
  using (is_active = true);

drop policy if exists banners_auth_all on public.banners;
create policy banners_auth_all on public.banners
  for all to authenticated
  using (true) with check (true);

grant select on public.banners to anon;
grant select, insert, update, delete on public.banners to authenticated;

-- ---------- reviews：匿名只读已通过、可提交待审核，管理员全权 ----------
alter table public.reviews enable row level security;

drop policy if exists reviews_public_read on public.reviews;
create policy reviews_public_read on public.reviews
  for select to anon
  using (status = 'approved');

drop policy if exists reviews_public_insert on public.reviews;
create policy reviews_public_insert on public.reviews
  for insert to anon
  with check (status = 'pending');

drop policy if exists reviews_auth_all on public.reviews;
create policy reviews_auth_all on public.reviews
  for all to authenticated
  using (true) with check (true);

grant select, insert on public.reviews to anon;
grant select, insert, update, delete on public.reviews to authenticated;

commit;

notify pgrst, 'reload schema';

-- ============================================================
-- 执行后验证探针（用站点公开的 anon key 请求 REST）：
--   GET    /rest/v1/reviews?status=eq.pending   → 应返回 []（看不到待审核）
--   GET    /rest/v1/reviews?status=eq.approved  → 应返回已通过评价
--   POST   /rest/v1/reviews {status:'approved'} → 应 401/403
--   PATCH  /rest/v1/banners?id=eq.<任意id>      → 应 401/403
--   后台以 Auth 登录后：评价审核通过/拒绝、海报位替换/清除 → 应成功
-- 注意：increment_helpful RPC 若非 security definer，匿名点「有帮助」
--       会被 reviews 策略拒绝；执行前请核查该函数定义，必要时改为
--       security definer 并固定 search_path。
-- 回滚（如需）：disable row level security on 两表即可恢复旧行为，
--       但回滚后匿名可写，切勿长期停留。
-- ============================================================

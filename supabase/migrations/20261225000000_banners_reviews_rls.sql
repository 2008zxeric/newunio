-- ============================================================
-- UNIO AROMA · P0 安全整改：banners / reviews RLS 策略（2026-12-25 第三批复核版）
--
-- 复核修正（相对首版）：
--   1. 首版 authenticated 全权 = 任何注册会员都能改海报/审评价。
--      改为 is_unio_admin() 管理员限定（Auth 邮箱 用户名@unioaroma.com
--      且 admin_users 启用），与 products 成本收口共用同一判定函数。
--   2. 先清掉两表全部旧策略，防 permissive 旧策略 OR 绕过新策略。
--   3. increment_helpful / get_helpful 改为 security definer 固定定义：
--      匿名只能给已通过评价 +1，函数内写死 search_path。
--      （旧函数定义仓库里没有，若线上签名不同，执行前按清单核查。）
--
-- ⚠️ 执行前检查清单（逐项打勾再执行）：
--   [ ] 前端无 service_role 版本已部署（PR#1 已合并部署，2026-12-25 确认）
--   [ ] 旧 service_role 已轮换/停用（2026-12-25 已停用 legacy 并撤销 JWT secret）
--   [ ] 每位管理员都有 Supabase Auth 账号（Authentication → Users 里有
--       用户名@unioaroma.com），且逐个实测能登录后台并做一次无害写入
--       （如评价审核备注/海报位保存原图）。旧 password_hash 兜底登录
--       不带 JWT，执行后将无法写这两表——这是预期收口，不是故障。
--   [ ] 核查线上函数签名：
--       select proname, pg_get_function_identity_arguments(oid), prosecdef
--         from pg_proc where proname in ('increment_helpful','get_helpful');
--       若参数名不是 review_id，先改前端 rpc 参数名或本文件参数名再执行。
--   [ ] 核查 reviews.helpful 列存在：
--       select column_name from information_schema.columns
--        where table_name='reviews' and column_name='helpful';
--   [ ] 备份两表当前策略清单留底：
--       select * from pg_policies where tablename in ('banners','reviews');
-- 执行：SQL Editor 整文件执行；随后按末尾探针验证。
-- ============================================================

begin;

-- ---------- 管理员判定（与 20261225010000 共用，任一先执行均可） ----------
create or replace function public.is_unio_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    split_part(auth.jwt() ->> 'email', '@', 2) = 'unioaroma.com'
    and exists (
      select 1 from public.admin_users a
      where a.username = split_part(auth.jwt() ->> 'email', '@', 1)
        and a.is_active = true
    ),
    false
  );
$$;
revoke all on function public.is_unio_admin() from public;
grant execute on function public.is_unio_admin() to anon, authenticated;

-- ---------- 清旧策略 ----------
do $$
declare pol record;
begin
  for pol in select tablename, policyname from pg_policies
             where schemaname = 'public' and tablename in ('banners','reviews')
  loop
    execute format('drop policy %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

-- ---------- banners：匿名只读启用图片位，管理员全权 ----------
alter table public.banners enable row level security;

create policy banners_public_read on public.banners
  for select to anon, authenticated
  using (is_active = true);

create policy banners_admin_all on public.banners
  for all to authenticated
  using (public.is_unio_admin())
  with check (public.is_unio_admin());

revoke all on public.banners from anon, authenticated;
grant select on public.banners to anon, authenticated;
grant insert, update, delete on public.banners to authenticated;

-- ---------- reviews：匿名只读已通过、可提交待审核，管理员全权 ----------
alter table public.reviews enable row level security;

create policy reviews_public_read on public.reviews
  for select to anon, authenticated
  using (status = 'approved');

create policy reviews_public_insert on public.reviews
  for insert to anon, authenticated
  with check (status = 'pending');

create policy reviews_admin_all on public.reviews
  for all to authenticated
  using (public.is_unio_admin())
  with check (public.is_unio_admin());

revoke all on public.reviews from anon, authenticated;
grant select, insert on public.reviews to anon, authenticated;
grant update, delete on public.reviews to authenticated;

-- ---------- helpful RPC：security definer，仅已通过评价 ----------
create or replace function public.increment_helpful(review_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.reviews
     set helpful = coalesce(helpful, 0) + 1
   where id = review_id and status = 'approved';
$$;
revoke all on function public.increment_helpful(uuid) from public;
grant execute on function public.increment_helpful(uuid) to anon, authenticated;

create or replace function public.get_helpful(review_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select helpful from public.reviews
                    where id = review_id and status = 'approved'), 0);
$$;
revoke all on function public.get_helpful(uuid) from public;
grant execute on function public.get_helpful(uuid) to anon, authenticated;

commit;

notify pgrst, 'reload schema';

-- ============================================================
-- 执行后验证探针（publishable key 匿名请求 REST）：
--   GET    /rest/v1/reviews?status=eq.pending   → []
--   GET    /rest/v1/reviews?status=eq.approved  → 已通过评价
--   POST   /rest/v1/reviews {status:'approved'} → 401/403
--   POST   /rest/v1/reviews {status:'pending',...} → 201（前台提交评价）
--   PATCH  /rest/v1/banners?id=eq.<任意id>      → 401/403
--   POST   /rest/v1/rpc/increment_helpful {review_id:<已通过评价id>} → 204 且计数+1
--   普通会员账号 PATCH banners / 改评价状态     → 401/403 或 0 行
--   管理员 Auth 登录后台：评价审核、海报替换/清除 → 成功
-- 回滚（紧急）：
--   alter table public.banners disable row level security;
--   alter table public.reviews disable row level security;
--   grant select, insert, update, delete on public.banners, public.reviews
--     to anon, authenticated;
--   （回滚后匿名可写，勿长期停留；helpful 函数保留无害）
-- ============================================================

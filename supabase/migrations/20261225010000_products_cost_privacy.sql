-- ============================================================
-- UNIO AROMA · P0 第三批：products 成本字段公开可读收口
--
-- 问题：公开接口（publishable key）可拉 products 全表，含
--   price（每升成本）、cost_per_liter、trial_cost、supplier_code/name、
--   purchase_history、total_inbound_ml/total_sales_ml/remaining_ml、
--   total_cost/total_revenue/total_profit、stock_quantity/stock_warning。
-- 方案：列权限 + RLS + 管理员 RPC（不拆表，避免进销存大迁移）：
--   - anon / authenticated 仅可 SELECT 公开列；敏感列 SELECT 全收回。
--   - 后台读敏感列走 admin_product_costs()（security definer + 管理员校验）。
--   - 写仍走原表：authenticated 有 INSERT/UPDATE 列权限，但 RLS 只放行管理员。
--   - 前台防下架回流走 inactive_product_codes()（只回 code）。
-- 前提（顺序写死）：
--   1. 本批前端代码（显式公开列查询 + RPC 回退）先合并部署；
--   2. 每位管理员能以 Supabase Auth（用户名@unioaroma.com）登录后台
--      （旧 password_hash 兜底登录不带 JWT，执行后后台读不到成本、
--       也看不到已下架商品，且写操作会被 RLS 拒绝）；
--   3. 再在 SQL Editor 执行本文件；4. 按末尾探针验证。
-- 回滚：见文件末尾（恢复表级 grant + disable RLS，勿长期停留）。
-- ============================================================

begin;

-- ---------- 管理员判定（Auth 邮箱 用户名@unioaroma.com 且 admin_users 启用） ----------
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

-- ---------- 后台读成本列 RPC ----------
create or replace function public.admin_product_costs()
returns table (
  id uuid, price numeric, cost_per_liter numeric, trial_cost numeric,
  supplier_code text, supplier_name text, purchase_history jsonb,
  total_inbound_ml numeric, total_sales_ml numeric, remaining_ml numeric,
  total_cost numeric, total_revenue numeric, total_profit numeric,
  stock_quantity numeric, stock_warning numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.price, p.cost_per_liter, p.trial_cost,
         p.supplier_code, p.supplier_name, p.purchase_history,
         p.total_inbound_ml, p.total_sales_ml, p.remaining_ml,
         p.total_cost, p.total_revenue, p.total_profit,
         p.stock_quantity, p.stock_warning
  from public.products p
  where public.is_unio_admin();
$$;
revoke all on function public.admin_product_costs() from public, anon;
grant execute on function public.admin_product_costs() to authenticated;

-- ---------- 前台防回流：只回已下架 code ----------
create or replace function public.inactive_product_codes()
returns table (code text)
language sql
stable
security definer
set search_path = public
as $$
  select p.code from public.products p where p.is_active = false and p.code is not null;
$$;
revoke all on function public.inactive_product_codes() from public;
grant execute on function public.inactive_product_codes() to anon, authenticated;

-- ---------- products RLS：清掉全部旧策略（防 permissive 旧策略 OR 绕过） ----------
alter table public.products enable row level security;
do $$
declare pol record;
begin
  for pol in select policyname from pg_policies
             where schemaname = 'public' and tablename = 'products'
  loop
    execute format('drop policy %I on public.products', pol.policyname);
  end loop;
end $$;

create policy products_public_read on public.products
  for select to anon, authenticated
  using (is_active = true);

create policy products_admin_all on public.products
  for all to authenticated
  using (public.is_unio_admin())
  with check (public.is_unio_admin());

-- ---------- 列权限：先全收回，再按清单发放（只发存在的列） ----------
revoke all on public.products from anon, authenticated;

do $$
declare
  public_cols text[] := array[
    'id','series_id','country_id','code','name_cn','name_en','element','category',
    'description','benefits','usage','xiaohongshu_url','image_url','gallery_urls',
    'is_active','sort_order','created_at','series_code','group_name','narrative',
    'alice_lab','specification','short_desc','alice_lab_diary','precautions',
    'recommendation','accent_color','status','cover_image','scientific_name',
    'price_5ml','price_10ml','price_15ml','price_30ml','price_50ml','price_60ml',
    'price_100ml','price_250ml','price_500ml','price_1000ml','price_piece',
    'extraction_method','related_countries','min_order_quantity','lab_diary',
    'reference_effects','similar_products','purchase_url','member_discount',
    'seo_title','seo_description','seo_keywords','fragrance_notes','appearance',
    'shelf_life','net_weight','usage_scenarios','video_url','origin','origin_country',
    'similar_ids','display_name','extraction_site','trial_size_ml','trial_price',
    'detail_intro','is_compound','blend_formula','artifact_specs','ingredients',
    'formulation','scent_pyramid'
  ];
  all_cols text;
  pub_cols text;
begin
  select string_agg(quote_ident(column_name), ', ')
    into all_cols
    from information_schema.columns
   where table_schema = 'public' and table_name = 'products';
  select string_agg(quote_ident(column_name), ', ')
    into pub_cols
    from information_schema.columns
   where table_schema = 'public' and table_name = 'products'
     and column_name = any (public_cols);

  -- 公开读：anon + authenticated 仅公开列
  execute format('grant select (%s) on public.products to anon, authenticated', pub_cols);
  -- 后台写：authenticated 全列 insert/update（行级由 RLS 管理员策略把关），
  -- 注意不给敏感列 select——后台读成本走 admin_product_costs RPC。
  execute format('grant insert (%s), update (%s) on public.products to authenticated', all_cols, all_cols);
  execute 'grant delete on public.products to authenticated';
end $$;

commit;

notify pgrst, 'reload schema';

-- ============================================================
-- 执行后探针（publishable key 匿名请求 REST）：
--   GET /rest/v1/products?select=code,price_5ml&limit=1     → 200 有数据
--   GET /rest/v1/products?select=price&limit=1              → 401/403（成本列）
--   GET /rest/v1/products?select=cost_per_liter&limit=1     → 401/403
--   GET /rest/v1/products?select=*&limit=1                  → 401/403（* 含敏感列）
--   GET /rest/v1/products?select=code&is_active=eq.false    → []（下架行不可见）
--   POST /rest/v1/rpc/inactive_product_codes {}             → 已下架 code 列表
--   匿名 PATCH products → 401/403；普通会员账号读成本列 → 401/403
--   管理员 Auth 登录后台：产品列表/利润页/进销存成本正常，上下架/改价成功
-- 回滚（紧急）：
--   grant select, insert, update, delete on public.products to anon, authenticated;
--   alter table public.products disable row level security;
--   （回滚后成本再次公开可读，仅作故障恢复，勿长期停留）
-- ============================================================

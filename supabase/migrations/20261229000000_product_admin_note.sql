-- ============================================================
-- UNIO AROMA · 商品内部备注 admin_note（2026-12-29）
--
-- 背景：老板要求商品/库存、报销、收支记录均可加备注并在列表显示。
--   报销/收支/进货/销售已有 notes / reimburse_notes 列，直接复用，无需迁移；
--   仅 products 无备注列，本文件新增 admin_note。
-- 安全口径（与成本收口 20261225010000 一致）：
--   - admin_note 属内部备注：不给 anon/authenticated SELECT 列权限，
--     匿名与普通会员不可读；前台公开列清单不含它，前台永不展示。
--   - 后台读取走 admin_product_costs() RPC（security definer + is_unio_admin 校验），
--     本文件重建该函数并追加 admin_note 返回列。
--   - 写入：authenticated 给 INSERT/UPDATE 列权限，行级由既有
--     products_admin_all RLS（is_unio_admin）把关。
-- 前提：成本收口 migration（20261225010000）已执行（is_unio_admin 已存在）。
-- 执行：SQL Editor 整文件执行；随后按末尾探针验证。
-- 未执行时前端优雅降级：备注显示「+备注」，保存时提示需执行本 migration，
--   商品主保存不受影响。
-- ============================================================

begin;

alter table public.products
  add column if not exists admin_note text;

comment on column public.products.admin_note is '后台内部备注（仅管理员可见，前台永不展示）';

-- 写入列权限（不给 SELECT：读取只走下方 RPC）
grant insert (admin_note), update (admin_note) on public.products to authenticated;
revoke select (admin_note) on public.products from anon, authenticated;

-- 重建管理员成本 RPC，追加 admin_note（返回列变更须先 drop）
drop function if exists public.admin_product_costs();
create function public.admin_product_costs()
returns table (
  id uuid, price numeric, cost_per_liter numeric, trial_cost numeric,
  supplier_code text, supplier_name text, purchase_history jsonb,
  total_inbound_ml numeric, total_sales_ml numeric, remaining_ml numeric,
  total_cost numeric, total_revenue numeric, total_profit numeric,
  stock_quantity numeric, stock_warning numeric, admin_note text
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
         p.stock_quantity, p.stock_warning, p.admin_note
  from public.products p
  where public.is_unio_admin();
$$;
revoke all on function public.admin_product_costs() from public, anon;
grant execute on function public.admin_product_costs() to authenticated;

commit;

notify pgrst, 'reload schema';

-- ============================================================
-- 执行后验证探针（publishable key 匿名请求 REST）：
--   GET /rest/v1/products?select=code,admin_note&limit=1  → 401/403（备注列不可读）
--   GET /rest/v1/products?select=code,price_5ml&limit=1   → 200（公开列不受影响）
--   管理员 Auth 登录后台：商品列表/库存页备注可显示、可行内编辑保存；
--     报销/收支/进货/销售列表备注与报销备注可显示、可行内编辑。
-- 回滚（紧急）：
--   alter table public.products drop column if exists admin_note;
--   并按 20261225010000 原定义重建 admin_product_costs()（不含 admin_note）。
-- ============================================================

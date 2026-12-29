-- ============================================================
-- UNIO AROMA · 库存批次 / COA / MSDS（2026-12-29，蓝图 §3.3 + 补漏 §3）
-- 批次级登记：批号/生产日期/有效期/数量/COA 关联，FEFO 出库、临期预警；
-- 订单行批次追溯预留 orders.batch_trace（发货时按 FEFO 自动写入实际批次）。
-- 安全：product_batches 管理员全量；anon 无表权限，仅可调
--   public_batches_by_code RPC 读「已公开」批次的元数据（批号/日期/文件链接），
--   不暴露数量/成本。products.coa_url/msds_url 为公开文件列。
-- 执行：SQL Editor 整文件执行；未执行时前端优雅降级（批次页提示未就绪、
--   前台溯源页显示「批次文件整理中」、发货照常不写 batch_trace）。
-- ============================================================

begin;

create table if not exists public.product_batches (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  batch_no text not null,
  production_date date,
  expiry_date date,
  quantity_ml numeric,
  quantity_pieces int,
  remaining_ml numeric,
  remaining_pieces int,
  status text not null default 'active'
    check (status in ('active','quarantine','expired','depleted')),
  coa_url text,
  coa_file_name text,
  msds_url text,
  msds_file_name text,
  is_public boolean not null default false,  -- true=前台溯源页可展示该批次元数据
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, batch_no)
);
create index if not exists product_batches_product_idx
  on public.product_batches (product_id, expiry_date);
create index if not exists product_batches_expiry_idx
  on public.product_batches (expiry_date) where status = 'active';

-- 商品级 COA/MSDS 文件（无批次文件时的兜底展示；无文件不伪造编号）
alter table public.products
  add column if not exists coa_url text,
  add column if not exists msds_url text;

-- 订单行批次追溯：[{code, batch_no, expiry_date, qty, assigned_at}]
alter table public.orders
  add column if not exists batch_trace jsonb not null default '[]'::jsonb;

-- ---------- RLS / 权限 ----------
alter table public.product_batches enable row level security;
revoke all on public.product_batches from anon;
grant select, insert, update, delete on public.product_batches to authenticated;

drop policy if exists batches_admin on public.product_batches;
create policy batches_admin on public.product_batches
  for all to authenticated
  using (public.is_unio_admin()) with check (public.is_unio_admin());

-- products 新公开列：anon/authenticated 可读、可由管理员写（沿用 products 既有 RLS）
grant select (coa_url, msds_url) on public.products to anon, authenticated;
grant insert (coa_url, msds_url), update (coa_url, msds_url)
  on public.products to authenticated;

-- batch_trace 不给 anon（订单内部追溯）
revoke all (batch_trace) on public.orders from anon;

-- ---------- 前台公开批次元数据（仅 is_public 且在售批次，FEFO 序） ----------
create or replace function public.public_batches_by_code(p_code text)
returns table (
  batch_no text, production_date date, expiry_date date,
  coa_url text, coa_file_name text, msds_url text, msds_file_name text
)
language sql stable security definer set search_path = public as $$
  select b.batch_no, b.production_date, b.expiry_date,
         b.coa_url, b.coa_file_name, b.msds_url, b.msds_file_name
    from public.product_batches b
    join public.products p on p.id = b.product_id
   where upper(p.code) = upper(trim(p_code))
     and p.is_active = true
     and b.is_public = true
     and b.status = 'active'
   order by b.expiry_date asc nulls last, b.production_date asc nulls last;
$$;
revoke all on function public.public_batches_by_code(text) from public;
grant execute on function public.public_batches_by_code(text) to anon, authenticated;

commit;
notify pgrst, 'reload schema';

-- 执行后探针：
--   select table_name from information_schema.tables where table_schema='public'
--     and table_name='product_batches'; → 1 行
--   select column_name from information_schema.columns where table_schema='public'
--     and ((table_name='products' and column_name in ('coa_url','msds_url'))
--       or (table_name='orders' and column_name='batch_trace')); → 3 行
--   匿名 REST GET /rest/v1/product_batches → 401/403
--   匿名 POST /rest/v1/rpc/public_batches_by_code {"p_code":"Y-J-003"} → 200 []
-- 回滚：
--   drop function if exists public.public_batches_by_code(text);
--   drop table if exists public.product_batches;
--   alter table public.products drop column if exists coa_url, drop column if exists msds_url;
--   alter table public.orders drop column if exists batch_trace;

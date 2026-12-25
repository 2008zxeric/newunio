-- ============================================================
-- UNIO AROMA · P0 第三批：礼盒建商品 + Y-T-083 补建 DB 记录（草案，入仓不自动执行）
--
-- 背景：
--   - Oriental Incense Gift Set（YX-INCENSE-001，$29.99 / ¥216）此前只有
--     前端 CURATED_PRODUCTS 硬编码、status=coming-soon 不能加购；老板已批准上架。
--     本批代码已把严选展馆状态改 live；本 SQL 再给它建 products 记录，
--     使其进入后台商品管理（上下架/库存/订单核销统一口径）。
--   - Y-T-083 Indonesian Patchouli 前台在售（¥158/5ml）但 DB 无记录，
--     后台看不见管不了；补建后与静态目录同 code 合并，计数不变。
-- 幂等：where not exists 按 code 防重复，重复执行安全。
-- 执行顺序：本批代码部署后执行即可；执行后前台总数 = 在售 DB + 目录独有，
--   礼盒入 DB 后总数 +1（严选展馆与馆藏陈列同 code 展示，购物车按 code 合并）。
-- 回滚：update products set is_active=false where code in ('YX-INCENSE-001','Y-T-083');
--       （Y-T-083 下架后前台防回流逻辑会将其隐藏；彻底回滚再 delete 两行。）
-- ============================================================

begin;

-- ---------- 东方线香礼盒 ----------
insert into public.products (
  code, name_cn, name_en, display_name, series_code, series_id, category,
  description, short_desc, specification, price_piece, stock_quantity,
  image_url, origin, is_active, sort_order
)
select
  'YX-INCENSE-001',
  '东方线香礼盒 · 三香',
  'Oriental Incense Gift Set · Trio',
  '东方线香礼盒',
  'jing',
  (select id from public.series where code = 'jing' limit 1),
  'incense',
  '檀香、沉香、桂花三款经典东方香型，手工线香配黄铜香插。UNIO 严选首发。',
  '檀香 · 沉香 · 桂花',
  '礼盒套装',
  216,
  1,
  '/home-hero-bg.webp',
  '福建 · 永春',
  true,
  999
where not exists (select 1 from public.products where code = 'YX-INCENSE-001');

-- ---------- Y-T-083 印尼广藿香（目录数据对齐） ----------
insert into public.products (
  code, name_cn, name_en, series_code, series_id, element, group_name,
  scientific_name, origin, specification, price_5ml, stock_quantity,
  image_url, is_active, sort_order
)
select
  'Y-T-083',
  '广藿香油',
  'Indonesian Patchouli',
  'yuan',
  (select id from public.series where code = 'yuan' limit 1),
  '土',
  '土',
  'Pogostemon cablin',
  '印度尼西亚',
  '5ml',
  158,
  1,
  '/product-images/Y-T-082.webp',
  true,
  999
where not exists (select 1 from public.products where code = 'Y-T-083');

commit;

-- 执行后核查：
--   select code, name_cn, price_piece, price_5ml, is_active from products
--    where code in ('YX-INCENSE-001','Y-T-083');
--   前台：礼盒可加购（严选展馆 + 馆藏陈列），广藿香后台可见可上下架。

-- ============================================================
-- UNIO AROMA · PayPal $1 测试商品（2026-12-30 Zhou「做一个1usd的测试单」）
-- price_piece ¥7.2 ÷ 7.2 = $1.00；纯测试单前端免邮，总价 $1。
-- 前端隐藏：不进首页/系列/搜索/SEO/计数，仅直达链接
--   https://www.unioaroma.com/#/collection?product=TEST-PAYPAL-1USD
-- 测完下架：update public.products set is_active=false where code='TEST-PAYPAL-1USD';
-- 幂等：on conflict 按 code 更新价格/上架，重复执行安全。
-- ============================================================
begin;
insert into public.products (
  code, name_cn, name_en, display_name, series_code, series_id, category,
  description, short_desc, specification, price_piece, stock_quantity,
  image_url, is_active, sort_order
)
select
  'TEST-PAYPAL-1USD',
  'PayPal 测试订单',
  'PayPal Test Order',
  'PayPal 测试订单',
  'jing',
  (select id from public.series where code = 'jing' limit 1),
  'test',
  '内部支付测试商品，请勿购买。Internal payment test item — please do not purchase.',
  '内部支付测试 · 请勿购买',
  '1件',
  7.2,
  1,
  '/product-placeholder.svg',
  true,
  9999
where not exists (select 1 from public.products where code = 'TEST-PAYPAL-1USD');
update public.products
  set price_piece = 7.2, is_active = true, stock_quantity = 1
  where code = 'TEST-PAYPAL-1USD';
commit;
notify pgrst, 'reload schema';
-- 探针：select code, name_en, price_piece, is_active from public.products
--   where code='TEST-PAYPAL-1USD'; → 1 行，price_piece=7.2，is_active=true
-- 回滚：update public.products set is_active=false where code='TEST-PAYPAL-1USD';

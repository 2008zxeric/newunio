import type { Product } from '../../lib/database.types';

// 待关注商品判定（看板待办与商品列表共用同一口径）
// 现有字段可判断的问题；COA/MSDS/批次效期无字段支撑，后续批次加字段后在此扩展。
export const PRICE_FIELDS = [
  'price_5ml', 'price_10ml', 'price_15ml', 'price_30ml',
  'price_50ml', 'price_100ml', 'price_piece',
] as const;

export type PriceField = (typeof PRICE_FIELDS)[number];

export const PRICE_FIELD_LABELS: Record<PriceField, string> = {
  price_5ml: '5ml',
  price_10ml: '10ml',
  price_15ml: '15ml',
  price_30ml: '30ml',
  price_50ml: '50ml',
  price_100ml: '100ml',
  price_piece: '单件',
};

export function productIssues(p: Product): string[] {
  const issues: string[] = [];
  if (!p.is_active) issues.push('已下架');
  const hasPrice = PRICE_FIELDS.some((f) => Number(p[f]) > 0);
  if (!hasPrice) issues.push('缺价');
  if (!p.image_url) issues.push('缺图');
  if (!p.name_en) issues.push('缺英文名');
  if (!p.code) issues.push('缺编码');
  if (p.is_active && Number(p.remaining_ml ?? 0) <= 0) issues.push('上架无库存');
  return issues;
}

export function needsAttention(p: Product): boolean {
  return productIssues(p).length > 0;
}

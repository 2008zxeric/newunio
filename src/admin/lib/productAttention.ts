import type { Product } from '../../lib/database.types';
import { scanClaims } from '../../lib/paymentCompliance';

// 待关注商品判定（看板待办与商品列表共用同一口径）
// 分级（2026-12-25 UX-2）：
// - 阻断级：已下架待处理 / 缺价 / 缺图 / 缺英文名 / 缺编码 / 功效宣称合规 —— 进待办计数与红点。
// - 提示级：上架无库存 —— 库存口径未定（stock_quantity 与 remaining_ml 双轨、
//   大量存量未录入），只单独计数提示，不进待办，避免 235 款全员待关注淹没真问题。
// 批次/COA 在「批次/COA」页独立预警（临期/缺COA），不进商品待关注，避免与阻断级混杂。
// 库存口径见 lib/batches.ts stockBasis：件数轨与 ml 轨任一有货即可售。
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

/**
 * 真实可售口径：件数库存与 ml 库存任一有货即可售。
 * 礼盒/广藿香等 stock_quantity=1、remaining_ml=0 的商品前台 In stock，
 * 后台不得再标「上架无库存」。
 */
export function hasSellableStock(p: Product): boolean {
  return Number(p.stock_quantity ?? 0) > 0 || Number(p.remaining_ml ?? 0) > 0;
}

export function blockingIssues(p: Product): string[] {
  const issues: string[] = [];
  if (!p.is_active) issues.push('已下架');
  const hasPrice = PRICE_FIELDS.some((f) => Number(p[f]) > 0);
  if (!hasPrice) issues.push('缺价');
  if (!p.image_url) issues.push('缺图');
  if (!p.name_en) issues.push('缺英文名');
  if (!p.code) issues.push('缺编码');
  // 功效宣称合规（支付核销+合规批）：医疗/治疗类禁用词命中进待关注，
  // 详情命中清单见「合规清单」页；存量在售不自动下架，人工改文案。
  if (scanClaims(p as any).length > 0) issues.push('功效宣称合规');
  return issues;
}

export function noticeIssues(p: Product): string[] {
  const issues: string[] = [];
  if (p.is_active && !hasSellableStock(p)) issues.push('上架无库存（双轨均0）');
  return issues;
}

export function productIssues(p: Product): string[] {
  return [...blockingIssues(p), ...noticeIssues(p)];
}

/** 待办口径：只有阻断级问题算待关注。 */
export function needsAttention(p: Product): boolean {
  return blockingIssues(p).length > 0;
}

/**
 * 行内编辑主规格价：单件价优先，其次 10ml（列表历史主显规格），
 * 再取第一个有价规格；全缺价时按品类给待填规格（香系列单件、其余 5ml）。
 */
export function primaryPriceField(p: Product): PriceField {
  if (Number(p.price_piece) > 0) return 'price_piece';
  if (Number(p.price_10ml) > 0) return 'price_10ml';
  const priced = PRICE_FIELDS.find((f) => Number(p[f]) > 0);
  if (priced) return priced;
  return p.category === 'aesthetic' || p.category === 'meditation' ? 'price_piece' : 'price_5ml';
}

/** 提示口径：库存未录/为 0，口径确认前不进待办红点。 */
export function needsStockNotice(p: Product): boolean {
  return noticeIssues(p).length > 0;
}

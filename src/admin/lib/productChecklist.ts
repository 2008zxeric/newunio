// 上架自检纯函数（UX-5）：向导 / 重新上架 / 批量上架共用同一口径。
// 阻断 = 看得见买不了 / 卖错价级问题，不清零不能上架；
// 警告 = 可上架，清单黄标留痕。存量已在售商品不追溯，只拦新建发布与重新上架。
import type { Product } from '../../lib/database.types';
import { PRICE_FIELDS, PRICE_FIELD_LABELS, type PriceField } from './productAttention';

export interface ChecklistIssue {
  level: 'blocking' | 'warning';
  code: string;
  message: string;
  /** 向导步号 1-5，点击定位 */
  step: number;
  field?: string;
}

export interface ChecklistResult {
  blocking: ChecklistIssue[];
  warnings: ChecklistIssue[];
  /** 同系列每 ml 价中位数（样本不足为 null，不做偏离判定） */
  seriesMedianPerMl: number | null;
  medianSampleSize: number;
}

export type ChecklistDraft = Partial<Product> & {
  benefits?: string[] | string;
  gallery_urls?: string[] | string;
};

const ML_FIELDS: { field: PriceField; ml: number }[] = [
  { field: 'price_5ml', ml: 5 },
  { field: 'price_10ml', ml: 10 },
  { field: 'price_15ml', ml: 15 },
  { field: 'price_30ml', ml: 30 },
  { field: 'price_50ml', ml: 50 },
  { field: 'price_100ml', ml: 100 },
];

export const ML_PRICE_FIELDS = ML_FIELDS;

// 子分类 → 系列（与 ProductEditForm.CATEGORY_SERIES_MAP 同口径，避免循环 import）
const CATEGORY_TO_SERIES: Record<string, string> = {
  jin: 'yuan', mu: 'yuan', shui: 'yuan', huo: 'yuan', tu: 'yuan',
  fire: 'yuan', metal: 'yuan', wood: 'yuan', water: 'yuan', earth: 'yuan', base: 'yuan',
  body: 'he', mind: 'he', soul: 'he',
  clear: 'sheng', nourish: 'sheng', soothe: 'sheng',
  aesthetic: 'jing', meditation: 'jing',
};

export function seriesCodeOf(p: ChecklistDraft): string | null {
  if (p.series_code) return p.series_code;
  const s = (p as Product).series;
  if (s && typeof s === 'object' && 'code' in s && s.code) return s.code;
  if (p.category && CATEGORY_TO_SERIES[p.category]) return CATEGORY_TO_SERIES[p.category];
  return null;
}

function median(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * 同系列每 ml 价中位数：取同系列在售商品每个 ml 规格的每 ml 价。
 * 样本 <5 不判定（新系列/香系列无 ml 价时不误拦）。
 */
export function seriesMedianPerMl(
  draft: ChecklistDraft,
  all: Product[],
  selfId?: string | null,
): { median: number | null; sampleSize: number } {
  const code = seriesCodeOf(draft);
  if (!code || code === 'jing') return { median: null, sampleSize: 0 };
  const perMl: number[] = [];
  for (const p of all) {
    if (selfId && p.id === selfId) continue;
    if (!p.is_active) continue;
    if (seriesCodeOf(p) !== code) continue;
    for (const { field, ml } of ML_FIELDS) {
      const price = Number(p[field]);
      if (price > 0) perMl.push(price / ml);
    }
  }
  if (perMl.length < 5) return { median: null, sampleSize: perMl.length };
  return { median: median(perMl), sampleSize: perMl.length };
}

const CLAIM_WORDS = ['治疗', '治愈', '疗效', '抗癌', '降血压', '降血糖', '消炎杀菌', '药用', '根治'];

export function checkProduct(
  draft: ChecklistDraft,
  all: Product[],
  selfId?: string | null,
): ChecklistResult {
  const blocking: ChecklistIssue[] = [];
  const warnings: ChecklistIssue[] = [];
  const block = (code: string, message: string, step: number, field?: string) =>
    blocking.push({ level: 'blocking', code, message, step, field });
  const warn = (code: string, message: string, step: number, field?: string) =>
    warnings.push({ level: 'warning', code, message, step, field });

  // ---- 基本信息 ----
  if (!draft.name_cn?.trim()) block('name_cn', '缺中文名，前台和后台都认不出这款', 1, 'name_cn');
  if (!draft.display_name?.trim()) block('display_name', '缺前台展示名，顾客看到的是空白', 1, 'display_name');
  if (!draft.name_en?.trim()) block('name_en', '缺英文名，英文站无法展示', 1, 'name_en');
  if (!draft.category) block('category', '未选系列/子分类，前台找不到归属', 1, 'category');
  const code = draft.code?.trim();
  if (!code) {
    block('code', '缺商品编码，库存与订单无法对账', 2, 'code');
  } else if (all.some(p => p.code === code && p.id !== selfId)) {
    block('code_dup', `编码 ${code} 已被其他商品占用，换一个编码`, 2, 'code');
  }

  // ---- 规格价格 ----
  const priced = PRICE_FIELDS.filter(f => Number(draft[f]) > 0);
  if (priced.length === 0) {
    block('price', '缺价：至少填一个规格价，否则上架也买不了', 2, 'price_5ml');
  }
  // 大规格总价低于小规格（100ml 标 5ml 价事故的直接防线）
  const mlPriced = ML_FIELDS
    .map(({ field, ml }) => ({ field, ml, price: Number(draft[field]) || 0 }))
    .filter(r => r.price > 0);
  for (let j = 1; j < mlPriced.length; j++) {
    const large = mlPriced[j];
    const priciestSmaller = mlPriced.slice(0, j).reduce((a, b) => (b.price > a.price ? b : a));
    if (large.price < priciestSmaller.price) {
      block(
        'price_inverted',
        `${PRICE_FIELD_LABELS[large.field]} 总价 ¥${large.price} 低于 ${PRICE_FIELD_LABELS[priciestSmaller.field]} 的 ¥${priciestSmaller.price}，大瓶比小瓶便宜，多半填错规格`,
        2, large.field,
      );
    }
  }
  // 每 ml 价偏离同系列中位数 >75% 阻断，>60% 警告
  const { median: med, sampleSize } = seriesMedianPerMl(draft, all, selfId);
  if (med && med > 0) {
    for (const { field, ml, price } of mlPriced) {
      const perMl = price / ml;
      const deviation = Math.abs(perMl - med) / med;
      if (deviation > 0.75) {
        block(
          'price_deviation',
          `${PRICE_FIELD_LABELS[field]} 每 ml ¥${perMl.toFixed(1)}，偏离同系列中位数 ¥${med.toFixed(1)}/ml 达 ${Math.round(deviation * 100)}%，疑似规格价填错`,
          2, field,
        );
      } else if (deviation > 0.6) {
        warn(
          'price_deviation_warn',
          `${PRICE_FIELD_LABELS[field]} 每 ml ¥${perMl.toFixed(1)}，偏离同系列中位数 ${Math.round(deviation * 100)}%，请确认是定价策略而非填错`,
          2, field,
        );
      }
    }
  }
  // 100ml 深折扣（审计 B 级 45 款，定性未定只警告）
  const p5 = Number(draft.price_5ml) || 0;
  const p100 = Number(draft.price_100ml) || 0;
  if (p5 > 0 && p100 > 0) {
    const ratio = (p100 / 100) / (p5 / 5);
    if (ratio >= 0.06 && ratio <= 0.23) {
      warn('deep_discount_100ml', `100ml 每 ml 价仅为 5ml 的 ${Math.round(ratio * 100)}%，确认是批发价而非错价`, 2, 'price_100ml');
    }
  }

  // ---- 图片 ----
  if (!draft.image_url?.trim()) block('image', '缺主图，前台卡片是空白', 3, 'image_url');
  const gallery = Array.isArray(draft.gallery_urls)
    ? draft.gallery_urls
    : String(draft.gallery_urls || '').split('\n').filter(s => s.trim());
  if (gallery.length === 0) warn('gallery', '相册为空，详情页只有主图', 3, 'gallery_urls');

  // ---- 库存（口径未定，只警告）----
  const hasStock = Number(draft.stock_quantity ?? 0) > 0 || Number(draft.remaining_ml ?? 0) > 0;
  if (!hasStock) warn('stock', '库存为 0 上架，顾客下单后可能无货可发', 4, 'stock_quantity');

  // ---- 内容完整度警告 ----
  if (!draft.scientific_name?.trim()) warn('scientific_name', '缺拉丁学名，专业感打折', 1, 'scientific_name');
  if (!draft.origin?.trim()) warn('origin', '缺产地', 1, 'origin');
  if (!draft.short_desc?.trim()) warn('short_desc', '缺短描述，卡片卖点空白', 1, 'short_desc');
  const benefitsText = Array.isArray(draft.benefits) ? draft.benefits.join(' ') : String(draft.benefits || '');
  const claim = CLAIM_WORDS.find(w => benefitsText.includes(w) || String(draft.short_desc || '').includes(w));
  if (claim) warn('claim', `功效文案含「${claim}」等医疗宣称词，合规风险，请改成体验描述`, 3, 'benefits');

  return { blocking, warnings, seriesMedianPerMl: med, medianSampleSize: sampleSize };
}

/** 重新上架/批量上架门：返回阻断原因文案数组，空 = 可上架。 */
export function relistBlockingMessages(
  product: Product,
  all: Product[],
): string[] {
  return checkProduct(product, all, product.id).blocking.map(i => i.message);
}

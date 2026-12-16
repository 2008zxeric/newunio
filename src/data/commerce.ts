/**
 * 交易模式注册表（commerce）
 *
 * UNIO 官网两条交易线：
 * 1. 馆藏陈列（inquiry，默认）：225 款作品多数为陈列、无正式库存。
 *    用户提交询单 → 我们确认库存 → 联系确认 → 再通知付款。绝不直接收款。
 * 2. 现货直付（direct）：有真实库存的成熟成品（严选展馆 + 明确备货的 UNIO 产品）。
 *    可直接 PayPal 美元付款，满 $49 包邮、未满运费 $12。
 *
 * 把某款产品改为现货直付：把它的 code 加进 DIRECT_PURCHASE_CODES 即可，
 * 卡片、详情页、购物车结算会自动切换为直付模式。
 */

export type SaleMode = 'direct' | 'inquiry';

/** 现货直付产品 code 清单（有真实库存才可加入） */
export const DIRECT_PURCHASE_CODES: string[] = [
  // 例：'Y-M-054', // 真薰衣草油（高地）——备货确认后取消注释
];

export function getSaleMode(code: string): SaleMode {
  if (DIRECT_PURCHASE_CODES.includes(code)) return 'direct';
  if (CURATED_PRODUCTS.some((p) => p.code === code && p.status === 'live')) return 'direct';
  return 'inquiry';
}

export const SALE_MODE_LABEL: Record<SaleMode, string> = {
  direct: '现货 · 可直接付款',
  inquiry: '馆藏陈列 · 确认库存后付款',
};

/**
 * 严选展馆（Curated Pavilion）：面向欧美市场的成熟成品线。
 * UNIO 以策展人身份选品、品控、讲产地；与馆藏陈列严格分开。
 * status: 'live' 可售（现货直付） / 'coming-soon' 筹备中（不可购买）
 */
export interface CuratedProduct {
  code: string;
  cn: string;
  en: string;
  descCn: string;
  descEn: string;
  /** 人民币标价（购物车与折算基准） */
  priceCny: string;
  /** 美元展示价 */
  priceUsd: number;
  origin: string;
  status: 'live' | 'coming-soon';
  image?: string;
}

export const CURATED_PRODUCTS: CuratedProduct[] = [
  {
    code: 'YX-INCENSE-001',
    cn: '东方线香礼盒 · 三香',
    en: 'Oriental Incense Gift Set · Trio',
    descCn: '檀香、沉香、桂花三款经典东方香型，手工线香配黄铜香插。UNIO 严选首发，样品品控中。',
    descEn:
      'Sandalwood, agarwood and osmanthus — three classic Oriental scents, handcrafted incense sticks with a brass holder. Curated by UNIO, now in quality testing.',
    priceCny: '¥216',
    priceUsd: 29.99,
    origin: '福建 · 永春',
    status: 'coming-soon',
  },
];

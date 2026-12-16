/**
 * 交易与库存模型（commerce）—— Eric 2026-12-16 定版
 *
 * 1. 所有产品默认库存 1 件，可直接下单付款（PayPal 美元 / 微信确认）。
 * 2. 超出库存的数量不收款：用户留下 WhatsApp / 微信 / 邮箱，
 *    到货后提醒（waitlist 订单进入后台「补货提醒」）。
 * 3. 后台订单管理顶部汇总：到货提醒名单 + 已售出待补货产品，提醒及时补货。
 *
 * 库存调整：某款卖完或备货更多时，在 STOCK_OVERRIDES 里改数字即可
 * （0 = 售罄只接受到货提醒；>1 = 现货多件）。
 * 注意：库存是前台展示口径，真实扣减靠后台订单核对——
 * 售出后请及时把该款改成 0，避免超卖；缺货订单承诺全额退款。
 */

export const DEFAULT_STOCK = 1;

/** 库存覆盖表：code → 库存件数（未列出的默认 1） */
export const STOCK_OVERRIDES: Record<string, number> = {
  // 例：'Y-M-054': 5,   // 真薰衣草油备货 5 件
  // 例：'Y-B-001': 0,   // 售罄
};

/**
 * 严选展馆（Curated Pavilion）：面向欧美市场的成熟成品线。
 * UNIO 以策展人身份选品、品控、讲产地；与馆藏陈列分开展示。
 * status: 'live' 可售 / 'coming-soon' 筹备中（库存 0，只接受到货提醒）
 */
export interface CuratedProduct {
  code: string;
  cn: string;
  en: string;
  descCn: string;
  descEn: string;
  priceCny: string;
  priceUsd: number;
  origin: string;
  status: 'live' | 'coming-soon';
  /** 现货件数（live 时生效） */
  stock?: number;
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
    stock: 0,
  },
  {
    code: 'YX-HOLDER-001',
    cn: '越窑青瓷香插',
    en: 'Yue Celadon Incense Holder',
    descCn: '越窑青瓷手工香插，茶席与书房的东方器物。样品品控中。',
    descEn: 'Handcrafted Yue celadon incense holder — an Oriental object for tea table and study. Now in quality testing.',
    priceCny: '¥144',
    priceUsd: 19.99,
    origin: '浙江 · 越窑',
    status: 'coming-soon',
    stock: 0,
  },
  {
    code: 'YX-LOTUS-001',
    cn: '莲花线香炉',
    en: 'Lotus Incense Burner',
    descCn: '手工莲花造型陶瓷线香炉，檀香沉香皆宜。样品品控中。',
    descEn: 'Handmade ceramic lotus incense burner for sandalwood and agarwood sticks. Now in quality testing.',
    priceCny: '¥108',
    priceUsd: 14.99,
    origin: '福建 · 德化',
    status: 'coming-soon',
    stock: 0,
  },
  {
    code: 'YX-CRYSTAL-001',
    cn: '扩香晶石套装',
    en: 'Aroma Crystal Diffusion Set',
    descCn: '无火扩香晶石，滴入精油即散香，适合卧室与办公桌。样品品控中。',
    descEn: 'Flame-free aroma crystals — add a few drops of essential oil and let the scent unfold. Now in quality testing.',
    priceCny: '¥180',
    priceUsd: 24.99,
    origin: '中国 · 义乌',
    status: 'coming-soon',
    stock: 0,
  },
  {
    code: 'YX-SET-001',
    cn: '东方香事礼盒 · 线香+青瓷香插',
    en: 'Oriental Incense Ritual Set · Incense + Celadon Holder',
    descCn: '三香线香礼盒配越窑青瓷香插，一套完成东方香事。样品品控中。',
    descEn: 'Trio incense gift set with a Yue celadon holder — the complete Oriental incense ritual in one box. Now in quality testing.',
    priceCny: '¥288',
    priceUsd: 39.99,
    origin: '福建永春 · 浙江越窑',
    status: 'coming-soon',
    stock: 0,
  },];

export function getStock(code: string): number {
  if (code in STOCK_OVERRIDES) return STOCK_OVERRIDES[code];
  const curated = CURATED_PRODUCTS.find((p) => p.code === code);
  if (curated) return curated.status === 'live' ? curated.stock ?? DEFAULT_STOCK : 0;
  return DEFAULT_STOCK;
}

/** 兼容旧调用：有库存即可直接付款 */
export type SaleMode = 'direct' | 'inquiry';
export function getSaleMode(code: string): SaleMode {
  return getStock(code) > 0 ? 'direct' : 'inquiry';
}

export const WAITLIST_NOTE_PREFIX = '到货提醒';

/** 海外发货政策（下单前明示，避免客人因时效投诉） */
export const SHIPPING_POLICY = {
  processing: '2–3 business days',
  deliveryUs: '7–12 business days',
  linesEn: [
    'Ships from China — please allow time for international delivery.',
    'Processing: 2–3 business days after payment.',
    'Delivery to the US: about 7–12 business days after dispatch.',
    'A tracking number is provided once shipped; track anytime under My Orders.',
    'Import duties/taxes, if any, are the buyer’s responsibility.',
  ],
  linesCn: [
    '从中国发出，国际配送需要时间，请预留时效。',
    '付款后 2–3 个工作日内配货发出。',
    '美国配送约 7–12 个工作日（发出后计）。',
    '发货后提供物流单号，可在「我的订单」随时跟踪。',
    '如产生进口关税，由买家承担。',
  ],
};

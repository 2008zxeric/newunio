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
 * 注意：管理员在后台核销订单为「已付款」时，系统按订单号幂等自动扣减
 * site_config 库存覆盖（2026-12-17 起）；手动覆盖仍可随时调整。
 * 缺货订单承诺全额退款。
 */

import type { ProductItem } from '../types';

export const DEFAULT_STOCK = 1;

/**
 * PayPal $1 测试商品（2026-12-30 Zhou「做一个1usd的测试单」）：
 * price_piece ¥7.2 ÷ 7.2 = $1.00（与结账整数美元口径一致）。
 * 仅直达链接 #/collection?product=TEST-PAYPAL-1USD 可见，
 * 不进首页/系列/搜索/SEO；纯测试单免邮，总价正好 $1。
 * 测完在后台下架即可（DB 记录见 migration 20261230030000）。
 */
export const TEST_PAYPAL_CODE = 'TEST-PAYPAL-1USD';
export const TEST_PAYPAL_PRODUCT: ProductItem = {
  no: 0,
  code: TEST_PAYPAL_CODE,
  series: 'jing',
  subgroup: '测试',
  cn: 'PayPal 测试订单',
  en: 'PayPal Test Order',
  origin: 'UNIO AROMA',
  prices: ['¥7.2/件'],
  tag: '测试',
  shortDesc: '内部支付测试 · 请勿购买',
  description: 'Internal payment test item — please do not purchase. 内部支付测试商品，请勿购买。',
  coaNumber: '',
  batchTrace: '',
  image: '/product-placeholder.svg',
  isActive: true,
  stock: 1,
};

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
  storyCn?: string; storyEn?: string;
  contentsCn?: string[]; contentsEn?: string[];
  usageCn?: string; usageEn?: string;
  cautionsCn?: string; cautionsEn?: string;
  packagingCn?: string; packagingEn?: string;
  specsCn?: string; specsEn?: string;
}

export const CURATED_PRODUCTS: CuratedProduct[] = [
  {
    code: 'YX-INCENSE-001',
    cn: '东方线香礼盒 · 三香',
    en: 'Oriental Incense Gift Set · Trio',
    descCn: '檀香、沉香、桂花三款经典东方香型，手工线香配黄铜香插。UNIO 严选首发。',
    descEn:
      'Sandalwood, agarwood and osmanthus — three classic Oriental scents, handcrafted incense sticks with a brass holder. Curated by UNIO.',
    priceCny: '¥216',
    priceUsd: 29.99,
    origin: '福建 · 永春',
    status: 'live',
    stock: 1,
    storyCn: "福建永春是中国制香重镇，香文化延续数百年。UNIO 从当地工坊严选三款经典香型：檀香沉静、沉香深邃、桂花清甜——一盒尝遍东方香气的三种性格，也是最适合第一次接触东方线香的入门礼盒。",
    storyEn: "Yongchun in Fujian is one of China historic incense towns, with a craft tradition spanning centuries. UNIO selected three classic scents from local workshops: calm sandalwood, deep agarwood and sweet osmanthus — three Oriental moods in one box, and the ideal first step into Oriental incense.",
    contentsCn: ["檀香线香 × 1 束", "沉香线香 × 1 束", "桂花线香 × 1 束", "黄铜香插 × 1", "UNIO 英文标签与试香卡"],
    contentsEn: ["Sandalwood incense sticks × 1 bundle", "Agarwood incense sticks × 1 bundle", "Osmanthus incense sticks × 1 bundle", "Brass incense holder × 1", "UNIO English label & scent card"],
    usageCn: "点燃香头，轻扇熄灭明火，只留红点，斜插于香插。通风处使用，每次一支，约燃 20–30 分钟。适合冥想、阅读、茶席与睡前放松。",
    usageEn: "Light the tip, fan out the flame until only an ember remains, and rest the stick in the holder. Use in a ventilated space, one stick at a time, about 20–30 minutes. For meditation, reading, tea and winding down.",
    cautionsCn: "燃烧时勿无人看管；远离儿童、宠物与易燃物；放在耐热平面上；孕妇、哮喘或对烟雾敏感者请先咨询医生；香灰冷却后再清理。",
    cautionsEn: "Never leave burning incense unattended. Keep away from children, pets and flammables; use on a heat-proof surface. If pregnant, asthmatic or smoke-sensitive, consult a doctor first. Let ash cool before disposal.",
    packagingCn: "礼盒装，UNIO 英文标签，附试香卡；外箱防压保护，国际小包发出。",
    packagingEn: "Gift box with UNIO English label and scent card, protective outer packaging for international shipping.",
    specsCn: "产地：福建永春 · 香型：檀香/沉香/桂花 · 燃烧：约 20–30 分钟/支",
    specsEn: "Origin: Yongchun, Fujian · Scents: sandalwood / agarwood / osmanthus · Burn time: about 20–30 min per stick",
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
    storyCn: "越窑是中国青瓷发源地之一，「千峰翠色」说的就是这抹青。手工拉坯、施釉，窑变让每一件的青色都略有不同——这是器物的性格，不是瑕疵。",
    storyEn: "Yue kilns are the birthplace of Chinese celadon, famed for its jade-green glaze. Each holder is hand-thrown and glazed; kiln variation means no two pieces share exactly the same green — character, not defect.",
    contentsCn: ["越窑青瓷香插 × 1", "防破损包装"],
    contentsEn: ["Yue celadon incense holder × 1", "Protective anti-break packaging"],
    usageCn: "线香斜插于插孔，置于茶席、书桌或玄关；香灰落入盘面，冷却后倾倒清理。适合搭配东方线香礼盒。",
    usageEn: "Rest an incense stick in the holder hole on a tea table, desk or entryway. Ash falls onto the dish; empty once cool. Pairs perfectly with the Oriental Incense Gift Set.",
    cautionsCn: "陶瓷易碎，避免磕碰跌落；燃烧中的线香勿无人看管；勿骤冷骤热。",
    cautionsEn: "Ceramic — handle with care and avoid drops. Never leave burning incense unattended. Avoid sudden temperature changes.",
    packagingCn: "防震内衬+硬盒，针对国际运输破损风险加固；破损包退换（拍照联系我们）。",
    packagingEn: "Shock-proof inner lining and rigid box, reinforced for international transit. Broken on arrival? Send a photo and we replace or refund.",
    specsCn: "产地：浙江越窑 · 材质：青瓷 · 工艺：手工拉坯施釉（尺寸定版后更新）",
    specsEn: "Origin: Yue kiln, Zhejiang · Material: celadon ceramic · Hand-thrown and glazed (dimensions after QC)",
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
    storyCn: "莲花是东方美学里最安静的意象。手工陶瓷莲花炉，线香立于莲心，香灰落入花瓣——焚香这件事本身就成了一幅画。",
    storyEn: "The lotus is the quietest symbol in Oriental aesthetics. This handmade ceramic burner holds the stick at the lotus heart while ash falls into the petals — burning incense becomes a small painting.",
    contentsCn: ["莲花陶瓷线香炉 × 1", "防破损包装"],
    contentsEn: ["Ceramic lotus incense burner × 1", "Protective anti-break packaging"],
    usageCn: "线香插入莲心孔，置于耐热平面；檀香、沉香、桂花皆宜。香灰冷却后清理花瓣。",
    usageEn: "Insert the stick into the lotus center on a heat-proof surface. Works with sandalwood, agarwood and osmanthus. Clean petals once ash is cool.",
    cautionsCn: "陶瓷易碎；燃烧时勿无人看管；远离儿童与易燃物。",
    cautionsEn: "Fragile ceramic. Never leave burning incense unattended; keep from children and flammables.",
    packagingCn: "防震包装，破损包退换。",
    packagingEn: "Shock-proof packaging; broken on arrival replaced or refunded.",
    specsCn: "产地：福建德化 · 材质：陶瓷 · 手工成型（尺寸定版后更新）",
    specsEn: "Origin: Dehua, Fujian · Ceramic, handmade (dimensions after QC)",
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
    storyCn: "无火扩香：晶石的多孔结构吸附精油，缓慢释放香气。没有明火、没有插电，卧室、办公桌、床头都安心——也是把 UNIO 精油用起来的最简单方式。",
    storyEn: "Flame-free diffusion: porous crystals absorb essential oil and release scent slowly. No flame, no plug — safe for bedroom, desk and bedside, and the simplest way to enjoy UNIO oils.",
    contentsCn: ["扩香晶石 × 1 份", "盛放容器 × 1", "使用说明卡"],
    contentsEn: ["Aroma crystals × 1 set", "Display vessel × 1", "Instruction card"],
    usageCn: "滴 5–10 滴精油于晶石上，静置散香；香气变淡后补滴即可。建议搭配真薰衣草、佛手柑或檀香。",
    usageEn: "Add 5–10 drops of essential oil onto the crystals and let the scent unfold. Re-apply when it fades. Lovely with true lavender, bergamot or sandalwood.",
    cautionsCn: "精油勿直接接触皮肤与家具表面；晶石不可食用，远离儿童；换香型前可用酒精棉擦拭晾干。",
    cautionsEn: "Keep oils off skin and furniture surfaces. Crystals are not edible; keep from children. Wipe with alcohol and dry before switching scents.",
    packagingCn: "礼盒装，附英文说明卡。",
    packagingEn: "Gift box with English instruction card.",
    specsCn: "扩香方式：无火吸附 · 适配：所有 UNIO 单方/复方精油（重量定版后更新）",
    specsEn: "Flame-free absorption diffusion · Works with all UNIO essential oils (weight after QC)",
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
    storyCn: "一套完成东方香事：永春三香线香配越窑青瓷香插。送礼不必再纠结搭配——香、器、礼盒一次到位，也是 UNIO 最推荐的入门与送礼选择。",
    storyEn: "The complete Oriental incense ritual in one box: Yongchun trio incense with a Yue celadon holder. No guesswork for gifting — scent, vessel and gift box together. Our most recommended starter and gift.",
    contentsCn: ["东方线香礼盒三香 × 1", "越窑青瓷香插 × 1", "UNIO 英文标签与试香卡", "礼盒包装"],
    contentsEn: ["Oriental incense trio × 1", "Yue celadon holder × 1", "UNIO English label & scent card", "Gift packaging"],
    usageCn: "点燃香头轻扇熄明火，斜插青瓷香插，通风处每次一支约 20–30 分钟。",
    usageEn: "Light, fan out the flame, rest in the celadon holder. Ventilated space, one stick, 20–30 minutes.",
    cautionsCn: "燃烧勿无人看管；陶瓷易碎；远离儿童、宠物与易燃物；烟雾敏感者先咨询医生。",
    cautionsEn: "Never leave burning incense unattended. Ceramic holder is fragile. Keep from children, pets and flammables; smoke-sensitive users consult a doctor.",
    packagingCn: "礼盒装+防震加固，破损包退换。",
    packagingEn: "Gift box with shock-proof reinforcement; breakage replaced or refunded.",
    specsCn: "产地：福建永春 · 浙江越窑 · 套装价比单买省 $9.99",
    specsEn: "Origin: Yongchun, Fujian · Yue kiln, Zhejiang · Save $9.99 vs buying separately",
  },];

/** 后台库存覆盖（site_config key='stock_overrides'，运行时注入，优先于代码默认值） */
let runtimeStockOverrides: Record<string, number> = {};
export function setRuntimeStockOverrides(map: Record<string, number>): void {
  runtimeStockOverrides = { ...map };
}
export function getRuntimeStockOverrides(): Record<string, number> {
  return { ...runtimeStockOverrides };
}

/** 严选精确美元价（.99 定价，与 PayPal 实收一致）；商店卡/详情显示用，防 ¥216 整数换算成 $30。 */
export function curatedUsdPrice(code: string): number | undefined {
  return CURATED_PRODUCTS.find((p) => p.code === code && p.status === 'live')?.priceUsd;
}

export function getStock(code: string): number {
  if (code in runtimeStockOverrides) return runtimeStockOverrides[code];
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

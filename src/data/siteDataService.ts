import { supabase } from '../lib/supabase';
import { ProductItem, Country, Banner, Review, InventoryItem, DictItem } from '../types';
import { ALL_PRODUCTS } from './catalogData';
import { DB_IMAGE_MAP } from './catalogData';
import { TEST_PAYPAL_CODE } from './commerce';

// 规范化产地显示：Supabase origin 原始值写法混杂（France(法国普罗旺斯)、澳洲、印尼、
// 中国蕲春、'-' 等 137 种），合并时统一为与本地目录一致的写法（国家·地区、' / ' 分隔）。
// 只改前台显示，不动数据库；后台仍见原始值。
const ORIGIN_SYNONYMS: Record<string, string> = {
  '澳洲': '澳大利亚', '澳州': '澳大利亚', '印尼': '印度尼西亚',
  '印度迈索尔': '印度·迈索尔', '普罗旺斯': '法国·普罗旺斯',
  '科西嘉': '法国·科西嘉', '科西嘉岛': '法国·科西嘉', '留尼旺': '法国·留尼旺',
  '苏格兰': '英国·苏格兰', '阿拉斯加': '美国·阿拉斯加',
  '中国蕲春': '中国·蕲春', '中国湖北': '中国·湖北', '中国云南': '中国·云南',
  '中国四川': '中国·四川', '中国湖北蕲春': '中国·湖北蕲春',
  '法国普罗旺斯': '法国·普罗旺斯', '法国留尼旺': '法国·留尼旺', '法国科西嘉': '法国·科西嘉',
  '印尼苏门答腊': '印度尼西亚·苏门答腊', '台湾': '中国台湾',
  '浙江': '中国·浙江', '河南': '中国·河南',
};
function normalizeOriginPart(part: string): string {
  let s = part.trim();
  // 英文(中文) → 取中文；中文(地区) → 国家·地区；中国(出口级) → 中国
  const m = s.match(/^(.+?)\((.+?)\)$/) || s.match(/^(.+?)（(.+?)）$/);
  if (m) {
    const [, head, inner] = m;
    if (/^[\x00-\x7F .]+$/.test(head)) s = inner.trim();
    else if (inner === '出口级') s = head.trim();
    else if (head === '苏门答腊') s = '印度尼西亚·苏门答腊';
    else s = `${head.trim()}·${inner.trim().replace(/岛$/, '')}`;
  }
  return ORIGIN_SYNONYMS[s] || s;
}
export function normalizeOrigin(raw: string | null | undefined, fallback: string): string {
  const s = (raw || '').trim();
  if (!s || s === '-') return fallback;
  if (s === 'Sumatra(苏门答腊/印尼)') return '印度尼西亚·苏门答腊';
  return s.split(/\s*\/\s*/).map(normalizeOriginPart).filter(Boolean).join(' / ') || fallback;
}

// 规范化 subgroup：数据库 element 全是五行值（基底油也被标成土/金/水），
// 直接用会破坏「基础/身体/心智/灵魂/清净/润养/舒缓/香境/禅思」等语义分组。
// 优先级：code 前缀(基底油) > 五行(element, 元系单方) > category > group_name
function normalizeSubgroup(p: any): string {
  const code = (p.code || '').toUpperCase();
  const g = (p.group_name || '').trim();
  const cat = (p.category || '').trim();
  const el = (p.element || '').trim();

  // ── 语义分组优先（数据库 group_name/category 含中英混合值，需先匹配）──

  // 基底油：code Y-B- 前缀 或 group 含「基础油」 或 category === base
  if (code.startsWith('Y-B-') || g.includes('基础油') || cat === 'base') return '基础';

  // 合系（element 也是五行值，必须优先于五行判断）
  if (g.includes('身体') || g.includes('Body') || cat.includes('身体') || cat === 'body') return '身体';
  if (g.includes('心智') || g.includes('Mind') || cat.includes('心智') || cat === 'mind') return '心智';
  if (g.includes('灵魂') || g.includes('Soul') || cat.includes('灵魂') || cat === 'soul') return '灵魂';

  // 生系
  if (g.includes('清净') || cat.includes('清净') || cat === 'clear') return '清净';
  if (g.includes('润养') || cat.includes('润养') || cat === 'nourish') return '润养';
  if (g.includes('舒缓') || cat.includes('舒缓') || cat === 'soothe') return '舒缓';

  // 香系
  if (g.includes('凝思') || g.includes('禅') || cat === 'meditation') return '香境';
  if (g.includes('芳香') || g.includes('美学') || cat === 'aesthetic') return '禅思';

  // 纯露（生系）：group_name === 纯露 → 按 category 或归入清净
  if (g.includes('纯露')) {
    if (cat === 'nourish') return '润养';
    if (cat === 'soothe') return '舒缓';
    return '清净';
  }

  // ── 元系单方精油：五行 element（金/木/水/火/土）保持原值 ──
  if (el === '金' || el === '木' || el === '水' || el === '火' || el === '土') return el;

  // 兜底
  return el || g || cat || '单方';
}




// ── 内存缓存：避免每次切换 Tab 都重新查 Supabase（首次 ~14s，缓存后 <10ms）──
const memoryCache = new Map<string, unknown>();
let productsPromise: Promise<ProductItem[]> | null = null;
let productsPromiseTs = 0;
let countriesPromise: Promise<Country[]> | null = null;
const PROMISE_TTL = 5 * 60 * 1000; // 5 分钟：后台/前台编辑保存后能自动看到新数据

function cachedOrFetch<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  if (memoryCache.has(key)) return Promise.resolve(memoryCache.get(key) as T);
  const p = fetcher().then((data) => {
    memoryCache.set(key, data);
    return data;
  });
  return p;
}

// Country coordinates lookup
export const COUNTRY_COORDS: Record<string, [number, number]> = {
  // Global Locations
  '保加利亚': [25.4, 42.7],
  '法国': [2.2, 46.2],
  '摩洛哥': [-5.8, 31.8],
  '阿曼': [57.0, 21.0],
  '埃及': [30.8, 26.8],
  '马达加斯加': [46.8, -18.7],
  '印度': [78.9, 20.5],
  '斯里兰卡': [80.8, 7.9],
  '海地': [-72.3, 19.0],
  '肯尼亚': [38.0, 0.0],
  '西班牙': [-3.7, 40.4],
  '葡萄牙': [-8.2, 39.4],
  '墨西哥': [-102.6, 23.6],
  '阿根廷': [-63.6, -38.4],
  '冰岛': [-19.0, 64.9],
  '奥地利': [14.6, 47.5],
  '波兰': [19.1, 51.9],
  '古巴': [-77.8, 21.5],
  '突尼斯': [10.2, 36.8],
  '塞舌尔': [55.5, -4.6],
  '多米尼加': [-69.9, 18.5],
  '印度尼西亚': [106.8, -6.2],
  '北马其顿': [21.4, 41.6],
  '泰国': [100.5, 13.7],
  '中国香港': [114.2, 22.3],
  '马来西亚': [101.7, 3.1],
  '希腊': [23.7, 38.0],
  '阿联酋': [54.3, 24.4],
  '越南': [105.8, 21.0],
  '日本': [139.7, 35.7],
  '菲律宾': [121.0, 14.6],
  '伊朗': [51.4, 35.7],
  '新加坡': [103.8, 1.3],
  '韩国': [127.0, 37.5],
  '尼泊尔': [85.3, 27.7],
  '土耳其': [32.8, 39.9],
  '哈萨克斯坦': [71.4, 51.1],
  '约旦': [35.9, 31.9],
  '中国澳门': [113.5, 22.2],
  '柬埔寨': [104.9, 11.5],
  '朝鲜': [125.7, 39.0],
  '德国': [13.4, 52.5],
  '意大利': [12.5, 41.9],
  '英国': [-0.1, 51.5],
  '荷兰': [4.9, 52.4],
  '丹麦': [12.6, 55.7],
  '匈牙利': [19.0, 47.5],
  '摩纳哥': [7.4, 43.7],
  '卢森堡': [6.1, 49.6],
  '南非': [28.0, -26.2],
  '津巴布韦': [31.0, -17.8],
  '毛里求斯': [57.5, -20.3],
  '美国': [-95.7, 37.1],
  '加拿大': [-106.3, 56.1],
  '巴西': [-51.9, -14.2],
  '澳大利亚': [133.8, -25.3],
  '秘鲁': [-75.0, -9.1],

  // Chinese Provinces & Regions
  '北京': [116.4, 39.9],
  '天津': [117.2, 39.1],
  '河北': [114.5, 38.0],
  '山西': [112.5, 37.8],
  '内蒙古': [111.7, 40.8],
  '辽宁': [123.4, 41.8],
  '吉林': [125.3, 43.8],
  '黑龙江': [126.6, 45.7],
  '上海': [121.5, 31.2],
  '江苏': [118.8, 32.1],
  '浙江': [120.2, 30.3],
  '安徽': [117.3, 31.8],
  '福建': [119.3, 26.1],
  '江西': [115.9, 28.7],
  '山东': [117.0, 36.7],
  '河南': [113.6, 34.8],
  '湖北': [112.3, 30.6],
  '湖南': [111.7, 28.2],
  '广东': [113.3, 23.1],
  '广西': [108.3, 23.7],
  '海南': [109.5, 19.2],
  '香港': [114.2, 22.3],
  '澳门': [113.5, 22.2],
  '重庆': [106.5, 29.5],
  '四川': [104.1, 30.6],
  '贵州': [106.7, 26.6],
  '云南': [101.5, 25.0],
  '西藏': [87.5, 34.1],
  '陕西': [108.9, 34.3],
  '甘肃': [103.8, 36.1],
  '青海': [96.4, 35.7],
  '宁夏': [106.2, 38.5],
  '新疆': [87.6, 43.8],
  '台湾': [121.5, 25.0],
  '中国': [104.2, 35.8],
};

// Fallback Global Fragrance Origins with Real GitHub Assets
export const FALLBACK_COUNTRIES: Country[] = [
  {
    id: 'c-bulgaria',
    name_cn: '保加利亚',
    name_en: 'Bulgaria',
    region: '欧洲',
    sub_region: '玫瑰谷 Kazanlak Valley',
    description: '全球顶级大马士革玫瑰原产地。高山冷泉与早晚晨露蒸馏出的精油，保留完整花香频次与微量植物活性成分。',
    technical_info: '蒸馏法萃取 · 铜锅低压蒸馏 · GC-MS 香茅醇/香叶醇达标',
    image_url: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/destinations/Bulgaria.webp',
    scenery_url: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/destinations/Bulgaria.webp',
    gallery_urls: [
      'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/destinations/Bulgaria.webp',
      'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/ericphoto/ind1.webp'
    ],
    eric_diary: '2016年5月拜访卡赞勒克玫瑰谷，晨曦5点花农手工采摘露水玫瑰，纯正高雅的香气令人震撼。',
    alice_diary: '大马士革玫瑰精油中的香茅醇与香叶醇天然比例极为精妙，在临床上对情绪疏导与肌肤提亮有着无可替代的安抚力量。',
    visit_count: 1420,
    is_active: true,
    sort_order: 1,
    coordinates: [25.4, 42.7]
  },
  {
    id: 'c-france',
    name_cn: '法国',
    name_en: 'France',
    region: '欧洲',
    sub_region: '普罗旺斯高地瓦朗索尔',
    description: '海拔800米以上高地野生狭叶薰衣草，低乙酸芳樟酯，高沉静调理气场，是纯净镇定与夜间舒压的黄金标准。',
    technical_info: '蒸汽蒸馏 · 极深镇静 · 双重有机认证',
    image_url: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/brand/brand.webp',
    scenery_url: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/brand/brand.webp',
    gallery_urls: [
      'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/brand/brand.webp'
    ],
    eric_diary: '瓦朗索尔的高地薰衣草带着凛冽而澄澈的木质草本香，非普通杂交薰衣草可比。',
    alice_diary: '海拔800米以上的狭叶薰衣草含有极高的乙酸芳樟酯，是神经系统与深层睡眠恢复的黄金调配基底。',
    visit_count: 2180,
    is_active: true,
    sort_order: 2,
    coordinates: [2.2, 46.2]
  },
  {
    id: 'c-oman',
    name_cn: '阿曼',
    name_en: 'Oman',
    region: '亚洲',
    sub_region: '多法尔高原 Dhofar',
    description: '神圣乳香波斯树脂原产地。沙漠元境裂痕中凝结出如琥珀般珍贵泪滴，蕴含神圣乳香酸，呼吸收束感极佳。',
    technical_info: '树脂冷凝蒸馏 · 高纯度 alpha-pinene 蒎烯 · 深层收束',
    image_url: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/destinations/Egypt.webp',
    scenery_url: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/destinations/Egypt.webp',
    gallery_urls: [
      'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/destinations/Egypt.webp'
    ],
    eric_diary: '多法尔绿洲与炽热岩石交界处的乳香树，每一滴泪滴都是元境生存的奇迹。',
    alice_diary: '神圣乳香树脂中的乳香酸能迅速安抚躁动呼吸，在冥想与能量收束配方中具有极高的定香与沉静价值。',
    visit_count: 980,
    is_active: true,
    sort_order: 3,
    coordinates: [57.0, 21.0]
  },
  {
    id: 'c-madagascar',
    name_cn: '马达加斯加',
    name_en: 'Madagascar',
    region: '非洲',
    sub_region: '诺西贝岛 Nosy Be',
    description: '特级依兰依兰(Ylang Ylang Extra)与罗文莎叶(Ravintsara)的元境乐园。浓郁甜美与清劲树脂相扣。',
    technical_info: '分段分级蒸馏 · 神经系统平衡',
    image_url: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/destinations/Madagascar.webp',
    scenery_url: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/destinations/Madagascar.webp',
    gallery_urls: [
      'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/destinations/Madagascar.webp'
    ],
    eric_diary: '印度洋暖风中的黄花依兰，散发着安抚心悸与提升欢愉感的异域暖香。',
    alice_diary: '分段蒸馏的特级依兰依兰花香分子极为丰盈，只需极低浓度即可在复方油中起到提振情致与平衡内分泌的作用。',
    visit_count: 1150,
    is_active: true,
    sort_order: 4,
    coordinates: [46.8, -18.7]
  },
  {
    id: 'c-sichuan',
    name_cn: '四川',
    name_en: 'Sichuan, China',
    region: '中国',
    sub_region: '蜀山贡嘎高山绿洲',
    description: '四川汉源蜀椒与高山竹林，带有辛香透彻的通透触觉，专用于驱寒排湿与空间辟秽。',
    technical_info: '超临界 CO2 萃取 · 辛香麻爽 · 空间气场净化',
    image_url: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/province/sichuan.webp',
    scenery_url: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/province/sichuan.webp',
    gallery_urls: [
      'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/province/sichuan.webp'
    ],
    eric_diary: '贡嘎雪山脚下的野花与高山松柏，是成都工作室调配五行木调配方的灵感源泉。',
    alice_diary: '四川高山竹林与蜀椒的辛香通透分子，对于祛湿散寒、辟秽清浊有着显著的古法芳疗效用。',
    visit_count: 1890,
    is_active: true,
    sort_order: 5,
    is_china_province: true,
    coordinates: [104.1, 30.6]
  },
  {
    id: 'c-hainan',
    name_cn: '海南',
    name_en: 'Hainan, China',
    region: '中国',
    sub_region: '五指山原生沉香区',
    description: '海南野生白木香（沉香），历经油脂自然沉淀，带有高古幽透的木质沉香气韵，为 UNIO 元香顶级珍藏。',
    technical_info: '低压温和蒸馏 · 沉香醇含量极其丰富 · 禅修与深度归真',
    image_url: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/province/hainan.webp',
    scenery_url: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/province/hainan.webp',
    gallery_urls: [
      'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/province/hainan.webp'
    ],
    eric_diary: '海南奇楠与海南白木沉香，是东方香道与西洋芳疗融合的核心基石。',
    alice_diary: '白木香沉香醇在微温下缓慢释放，能诱发脑波进入深层 Alpha 波状态，为高阶禅修与身心归真的灵魂基底。',
    visit_count: 1620,
    is_active: true,
    sort_order: 6,
    is_china_province: true,
    coordinates: [109.5, 19.2]
  }
];

const PRODUCTS_LS_KEY = 'unio_products_ls_v3'; // v3: 作废含通用 price(每升成本)误作售价的旧缓存

/** 读取 localStorage 持久化产品缓存（TTL 内直接返回，刷新页面秒开不重新请求 Supabase） */
const LS_STALE_MAX = 30 * 60 * 1000; // SWR：30 分钟内旧缓存先渲染，后台刷新后事件通知
function readProductsLsCache(): { data: ProductItem[]; fresh: boolean } | null {
  try {
    const raw = localStorage.getItem(PRODUCTS_LS_KEY);
    if (!raw) return null;
    const { ts, data } = JSON.parse(raw);
    const age = Date.now() - ts;
    if (age < LS_STALE_MAX && Array.isArray(data) && data.length > 0) {
      return { data: data as ProductItem[], fresh: age < PROMISE_TTL };
    }
  } catch (e) {
    console.error('read products ls cache failed', e);
  }
  return null;
}

function writeProductsLsCache(data: ProductItem[]) {
  try {
    localStorage.setItem(PRODUCTS_LS_KEY, JSON.stringify({ ts: Date.now(), data }));
  } catch (e) {
    console.error('write products ls cache failed', e);
  }
}

export async function fetchProductsFromSupabase(): Promise<ProductItem[]> {
  // localStorage 缓存：新鲜（<5min）直接返回；陈旧（<30min）先返回秒开，
  // 后台刷新完成后派发 unio:products-updated，页面监听后无感更新（SWR）。
  const lsCached = readProductsLsCache();
  if (lsCached?.fresh) {
    memoryCache.set('products', lsCached.data);
    return lsCached.data;
  }
  // 立即返回 catalogData 225 款（完整目录，含价格），页面秒开不卡 loading
  // 防御：productsPromise 只接受真正的 Promise<数组>；HMR/异常可能残留函数引用
  if (productsPromise && typeof productsPromise.then === 'function' && Date.now() - productsPromiseTs < PROMISE_TTL) {
    const cached = await productsPromise;
    return Array.isArray(cached) ? cached : ALL_PRODUCTS;
  }

  // 1. 先立即 resolve catalogData（同步可用，页面不等待）
  const fallback = Promise.resolve(ALL_PRODUCTS);
  // 日记长文拆块：后台动态加载后补齐并派发更新（首屏不带 ~100KB gzip 长文）
  import('./diaryLoader').then(({ loadDiaryMap }) => loadDiaryMap()).then((PRODUCT_DIARY_MAP) => {
    const enriched = ALL_PRODUCTS.map((p) => {
      const diary = PRODUCT_DIARY_MAP[p.code];
      return diary ? { ...p, ericNotes: diary.ericNotes, aromatherapistNotes: diary.aromatherapistNotes } : p;
    });
    (window as any).__unioDiaryMap = PRODUCT_DIARY_MAP;
    try { window.dispatchEvent(new CustomEvent('unio:diary-loaded')); } catch { /* noop */ }
    return enriched;
  }).catch(() => {});
  memoryCache.set('products', ALL_PRODUCTS);

  // 2. 后台异步用 Supabase 增强并更新缓存（网络慢/失败不影响首屏）
  productsPromiseTs = Date.now();
  productsPromise = (async () => {
    try {
      const timeout = new Promise<{ data: null; error: { message: string } }>((resolve) =>
        setTimeout(() => resolve({ data: null, error: { message: 'timeout' } }), 12000)
      );
      // 性能专项：前台只取列表/详情骨架需要的列。长文本（narrative/detail_intro/
      // alice_lab*/description 等）占全列查询 212KB gzip 的一半以上，详情文案
      // 已由 productCopy 按需加载 + catalogData 日记兜底，不再全量下发。
      const query = supabase
        .from('products')
        .select('id,code,name_cn,name_en,element,category,image_url,gallery_urls,is_active,sort_order,series_code,group_name,specification,short_desc,accent_color,status,cover_image,scientific_name,price_5ml,price_10ml,price_15ml,price_30ml,price_piece,extraction_method,origin,display_name,is_compound,blend_formula,artifact_specs,ingredients,formulation,scent_pyramid')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });
      // 防回流 RPC 与主查询并行（原串行多等一轮往返）
      const inactivePromise = supabase.rpc('inactive_product_codes');
      const result = await Promise.race([query, timeout]);

      const { data, error } = result as any;
      if (error || !data || data.length === 0) {
        return ALL_PRODUCTS;
      }

      // ── 合并策略：Supabase 真实数据 + catalogData 补全缺失款（225 款完整目录）──
      // TEST- 测试商品不进列表/计数/搜索，仅直达链接可见（commerce.ts）
      const dbProducts = data.filter((p: any) => p.code !== TEST_PAYPAL_CODE).map((p: any, idx: number) => ({
        id: p.id,
        no: p.sort_order || idx + 1,
        code: p.code || `Y-${idx + 1}`,
        series: (p.series_code || p.series_id || 'yuan') as any,
        subgroup: normalizeSubgroup(p),
        cn: p.name_cn || ALL_PRODUCTS.find((cp) => cp.code === p.code)?.cn || p.code,
        // 香系列 DB name_en 为单词诗意名（Crackled/Rollerball 等，与实物不符），
        // 优先用本地目录的完整描述名（Aroma Stone Set/Awareness Mala Beads）
        en: (p.series_code === 'jing' && ALL_PRODUCTS.find((cp) => cp.code === p.code)?.en)
          || p.name_en || ALL_PRODUCTS.find((cp) => cp.code === p.code)?.en || p.name_cn || '',
        origin: normalizeOrigin(p.origin, ALL_PRODUCTS.find((cp) => cp.code === p.code)?.origin || '全球原产地'),
        // DB 拉丁名占位 '-'（香系列 10 款）不直露前台，回退本地目录或留空
        latinName: (p.scientific_name && p.scientific_name !== '-')
          ? p.scientific_name
          : ALL_PRODUCTS.find((cp) => cp.code === p.code)?.latinName,
        prices: (() => {
          const dbPrices = [
            p.price_5ml ? `¥${p.price_5ml}/5ml` : null,
            p.price_10ml ? `¥${p.price_10ml}/10ml` : null,
            p.price_15ml ? `¥${p.price_15ml}/15ml` : null,
            p.price_30ml ? `¥${p.price_30ml}/30ml` : null,
            p.price_piece ? `¥${p.price_piece}/套` : null,
            // 通用 p.price 为每升成本，绝不作前台售价（2026-12-19 Eric 批准修复）；
            // 合/生/香 DB 无规格价字段，靠下方回退本地目录规格价展示与售卖。
          ].filter(Boolean) as string[];
          // DB 无规格价时回退本地目录价（合10ml/生100ml/香件等规格价在此）
          return dbPrices.length ? dbPrices : (ALL_PRODUCTS.find((cp) => cp.code === p.code)?.prices || []);
        })(),
        tag: p.element || p.category || '元境精油',
        shortDesc: p.short_desc || ALL_PRODUCTS.find((cp) => cp.code === p.code)?.shortDesc || p.description?.slice(0, 30) || '有机萃取，纯素原生气息',
        description: ALL_PRODUCTS.find((cp) => cp.code === p.code)?.shortDesc || p.short_desc || '',
        coaNumber: '', // 真实 COA 以批次文件为准，不伪造编号
        batchTrace: '',
        // 寻芳人 ERIC 手记（全球寻香感悟 narrative）
        aromatherapistNotes: (window as any).__unioDiaryMap?.[p.code]?.aromatherapistNotes || ALL_PRODUCTS.find((cp) => cp.code === p.code)?.aromatherapistNotes || '',
        isCompound: p.is_compound === true || p.series_code === 'he' || undefined,
        blendFormula: p.blend_formula || ALL_PRODUCTS.find((cp) => cp.code === p.code)?.blendFormula || undefined,
        artifactSpecs: p.artifact_specs || ALL_PRODUCTS.find((cp) => cp.code === p.code)?.artifactSpecs || undefined,
        ingredients: p.ingredients ? (typeof p.ingredients === 'string' ? JSON.parse(p.ingredients) : p.ingredients) : undefined,
        formulation: p.formulation || undefined,
        scentPyramid: p.scent_pyramid || undefined,
        // ERIC 寻香旅记（narrative/eric_diary 为产品目录真实旅记，优先使用；无则回退模板）
        ericNotes: (window as any).__unioDiaryMap?.[p.code]?.ericNotes
          || `${normalizeOrigin(p.origin, '元境原产地')}风土考察手记：亲赴实地评估土壤、海拔与蒸馏工艺。`,
        // Alice 芳疗日记（实验室临床观察 alice_lab；为空回退 catalogData 生成值——合系列配方试验日记等）
        aliceDiary: ALL_PRODUCTS.find((cp) => cp.code === p.code)?.aliceDiary || undefined,
        image: DB_IMAGE_MAP[p.code] || p.image_url || ALL_PRODUCTS.find((cp) => cp.code === p.code)?.image || '/product-placeholder.svg',
        gallery_urls: p.gallery_urls || [],
        isActive: p.is_active !== false,
        stock: p.stock || 50,
      }));

      // catalogData 中数据库没有的款 → 追加；但数据库里已下架（is_active=false）的款不得回流展示
      const dbCodes = new Set(dbProducts.map((p: any) => p.code));
      // RLS 收口后 anon 读不到 is_active=false 行，改走只回 code 的 RPC
      // （migration 20261225010000）；未执行 migration 时回退直查。
      let inactiveCodes = new Set<string>();
      const rpcRes = await inactivePromise;
      if (!rpcRes.error && Array.isArray(rpcRes.data)) {
        inactiveCodes = new Set((rpcRes.data as any[]).map((r) => r.code).filter(Boolean));
      } else {
        const inactiveRes = await supabase.from('products').select('code').eq('is_active', false);
        inactiveCodes = new Set<string>(
          (((inactiveRes as any).data || []) as any[]).map((r) => r.code).filter(Boolean)
        );
      }
      const extra = ALL_PRODUCTS.filter((c) => !dbCodes.has(c.code) && !inactiveCodes.has(c.code));
      const dbCount = dbProducts.length;
      const merged = [
        ...dbProducts,
        ...extra.map((c, idx) => ({
          ...c,
          no: dbCount + idx + 1,
          isActive: true,
          stock: c.stock || 50,
        })),
      ];
      // 关键：数据库 sort_order 大量重复（999×114），强制按合并顺序重排 no，保证 React key 唯一
      return merged.map((p, idx) => ({ ...p, no: idx + 1 }));
    } catch (e) {
      console.warn('Supabase products fetch fallback to ALL_PRODUCTS:', e);
      return ALL_PRODUCTS;
    }
  })();
  // 成功路径写入 localStorage 持久缓存（刷新后秒开）+ 通知页面无感更新
  productsPromise = productsPromise.then((data) => {
    if (data && data !== ALL_PRODUCTS && data.length > 0) {
      writeProductsLsCache(data);
      memoryCache.set('products', data);
      try { window.dispatchEvent(new CustomEvent('unio:products-updated', { detail: data })); } catch { /* noop */ }
    }
    return data;
  });
  // SWR：有陈旧缓存先秒开，后台刷新由上方 promise 完成并派发事件
  if (lsCached && !lsCached.fresh) return lsCached.data;
  return productsPromise;
}


// 寻香世界代表图纠错覆盖（2026-12-19 Eric 指出留尼汪/埃塞俄比亚/索马里/苏格兰/德国及亚洲多国图片不对）：
// 全面核查 105 地标——13 处 DB 无图（此前回退通用底图）+ 15 处张冠李戴/失效图，
// 统一替换为 Wikimedia Commons 对应国家代表图（逐张目视验证）；DB 数据不动，前端覆盖。旧仓库 destinations 仅 26 张、ericphoto 分支已不存在，无可恢复映射。
const ATLAS_IMAGE_OVERRIDES: Record<string, string> = {
  '缅甸': 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/46/Bagan01.jpg/1280px-Bagan01.jpg',
  '阿曼': 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/12/Wahiba_Sands_banner.jpg/1280px-Wahiba_Sands_banner.jpg.webp',
  '巴拉圭': 'https://commons.wikimedia.org/wiki/Special:FilePath/Clock_tower_-_Jesuit_Reduction_of_Trinidad_-_Paraguay.JPG?width=1400',
  '新西兰': 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b6/Milford_Sound_%28New_Zealand%29.JPG/960px-Milford_Sound_%28New_Zealand%29.JPG',
  '危地马拉': 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d6/Guatemala-1595_-_Temple_of_the_Great_Jaguar_%282214578316%29.jpg/1280px-Guatemala-1595_-_Temple_of_the_Great_Jaguar_%282214578316%29.jpg',
  '牙买加': 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1b/Blue_Lagoon%2C_Jamaica_-_panoramio.jpg/960px-Blue_Lagoon%2C_Jamaica_-_panoramio.jpg',
  '留尼汪': 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/65/Piton_de_La_Fournaise_-_Paysage_de_l%27%C3%AEle_de_La_R%C3%A9union.jpg/1280px-Piton_de_La_Fournaise_-_Paysage_de_l%27%C3%AEle_de_La_R%C3%A9union.jpg',
  '埃塞俄比亚': 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Bete_Giyorgis_01.jpg/960px-Bete_Giyorgis_01.jpg.webp',
  '索马里': 'https://commons.wikimedia.org/wiki/Special:FilePath/Aerial_view_of_Alula_town.jpg?width=1280',
  '苏格兰': 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/42/View_towards_the_Quiraing.jpg/960px-View_towards_the_Quiraing.jpg',
  '斐济': 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/89/Mamanuca_Islands_-_panoramio_%281%29.jpg/960px-Mamanuca_Islands_-_panoramio_%281%29.jpg.webp',
  '不丹': 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Taktsang_Monastery%2C_Bhutan_03.jpg/1280px-Taktsang_Monastery%2C_Bhutan_03.jpg',
  '老挝': 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/05/Kuang_Si_Falls_and_a_turquoise_water_pool_in_Luang_Prabang_province_Laos.jpg/1280px-Kuang_Si_Falls_and_a_turquoise_water_pool_in_Luang_Prabang_province_Laos.jpg',
  '突尼斯': 'https://commons.wikimedia.org/wiki/Special:FilePath/Tunisie_Sidi_Bousaid_01.jpg?width=1280',
  '北马其顿': 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/af/View_of_Ohrid.jpg/1280px-View_of_Ohrid.jpg',
  '多米尼加': 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e3/SantoDomingoedit.JPG/1280px-SantoDomingoedit.JPG',
  '泰国': 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ad/Wat_arun3.jpg/960px-Wat_arun3.jpg',
  '约旦': 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f5/Petra_Jordan_BW_21.JPG/1280px-Petra_Jordan_BW_21.JPG',
  '斯里兰卡': 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/The_Lion_Rock%2C_Sigiriya%2C_Sri_Lanka.jpg/1280px-The_Lion_Rock%2C_Sigiriya%2C_Sri_Lanka.jpg',
  '德国': 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1f/Schwangau_-_Schloss_Neuschwanstein_(b).JPG/1280px-Schwangau_-_Schloss_Neuschwanstein_(b).JPG',
  '奥地利': 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/26/Hallstatt_-_Gesamtansicht.jpg/1280px-Hallstatt_-_Gesamtansicht.jpg',
  '丹麦': 'https://commons.wikimedia.org/wiki/Special:FilePath/Nyhavn_Copenhagen_2.jpg?width=1280',
  '匈牙利': 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4c/Parlamentsgeb%C3%A4ude_Budapest.jpg/1280px-Parlamentsgeb%C3%A4ude_Budapest.jpg',
  '波兰': 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e2/20091114_Krakow_Wawel_7770.jpg/1280px-20091114_Krakow_Wawel_7770.jpg',
  '南极洲': 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fa/00_2159_Eisberge_in_der_Gerlache_Stra%C3%9Fe_%28Antarktis%29.jpg/1280px-00_2159_Eisberge_in_der_Gerlache_Stra%C3%9Fe_%28Antarktis%29.jpg',
  '辽宁': 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e4/Skyline_of_Shenyang_3.jpg/1280px-Skyline_of_Shenyang_3.jpg',
  '黑龙江': 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/94/26935-Harbin_%2829661238117%29.jpg/960px-26935-Harbin_%2829661238117%29.jpg.webp',
  '古巴': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Old_Havana_%2838506432554%29.jpg/960px-Old_Havana_%2838506432554%29.jpg',
};

export async function fetchCountriesFromSupabase(): Promise<Country[]> {
  if (countriesPromise) return countriesPromise;
  countriesPromise = cachedOrFetch('countries', async () => {
    try {
      const { data, error } = await supabase
        .from('countries')
        .select('*')
        .order('sort_order', { ascending: true });

    if (error || !data || data.length === 0) {
      return FALLBACK_COUNTRIES;
    }

    const CHINA_PROVINCES = [
      '北京', '天津', '河北', '山西', '内蒙古', '辽宁', '吉林', '黑龙江',
      '上海', '江苏', '浙江', '安徽', '福建', '江西', '山东', '河南',
      '湖北', '湖南', '广东', '广西', '海南', '重庆', '四川', '贵州',
      '云南', '西藏', '陕西', '甘肃', '青海', '宁夏', '新疆', '台湾', '香港', '中国香港', '澳门', '中国澳门', '中国'
    ];

    return data.map((c: any) => {
      const fixUrl = (url?: string) => {
        if (!url) return undefined;
        if (url.startsWith('/assets/')) {
          return `https://raw.githubusercontent.com/2008zxeric/unio-aroma/main${url}`;
        }
        return url;
      };

      const isChina =
        c.region === '神州' ||
        c.region === '中国' ||
        c.is_china === true ||
        c.is_china_province === true ||
        CHINA_PROVINCES.some((p) => c.name_cn && c.name_cn.includes(p));

      const rawImg = ATLAS_IMAGE_OVERRIDES[c.name_cn] || c.image_url || c.scenery_url;
      const fixedImg = fixUrl(rawImg) || '/home-hero-bg.webp';
      const fixedScenery = ATLAS_IMAGE_OVERRIDES[c.name_cn] || fixUrl(c.scenery_url) || fixedImg;

      return {
        ...c,
        is_china_province: isChina,
        region: isChina ? (c.region === '神州' ? '神州' : '中国') : c.region,
        coordinates: COUNTRY_COORDS[c.name_cn] || [100.0, 30.0],
        image_url: fixedImg,
        scenery_url: fixedScenery,
        gallery_urls: Array.isArray(c.gallery_urls) && c.gallery_urls.length > 0
          ? c.gallery_urls.map(fixUrl)
          : [fixedScenery],
      };
    });
    } catch (e) {
      console.warn('Supabase countries fetch fallback to FALLBACK_COUNTRIES:', e);
      return FALLBACK_COUNTRIES;
    }
  });
  return countriesPromise;
}

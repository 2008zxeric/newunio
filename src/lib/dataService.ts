import { supabase } from './supabase';
import { swrFetch, invalidateAdminCache, peekAdminCache } from './adminCache';
export { peekAdminCache, invalidateAdminCache };
import type { 
  Product, Country, Series, SeriesCode, Banner, SiteText, HomeRecommend,
  PurchaseRecord, SalesRecord, ProductInventory, DictItem, AdminUser, FinanceRecord
} from './database.types';

// ============================================
// 通用 CRUD 基类
// ============================================

async function getAll<T>(table: string, options?: {
  filters?: Record<string, any>;
  orderBy?: { column: string; ascending?: boolean };
  limit?: number;
}): Promise<T[]> {
  return swrFetch(`table:${table}:${JSON.stringify(options || {})}`, async () => {
  let query = supabase.from(table).select('*');
  
  if (options?.filters) {
    for (const [key, value] of Object.entries(options.filters)) {
      if (value !== undefined && value !== null) {
        query = query.eq(key, value);
      }
    }
  }
  
  if (options?.orderBy) {
    query = query.order(options.orderBy.column, { ascending: options.orderBy.ascending ?? true });
  }
  
  if (options?.limit) {
    query = query.limit(options.limit);
  }
  
  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as T[];
  });
}

async function getById<T>(table: string, id: string): Promise<T | null> {
  const { data, error } = await supabase.from(table).select('*').eq('id', id).single();
  if (error) return null;
  return data as T;
}

async function create<T>(table: string, record: Partial<T>): Promise<T> {
  const { data, error } = await supabase.from(table).insert(record as any).select().single();
  if (error) throw error;
  invalidateAdminCache(`table:${table}`); invalidateAdminCache('inventory:'); invalidateAdminCache('stats:');
  return data as T;
}

async function update<T>(table: string, id: string, record: Partial<T>): Promise<T> {
  const { data, error } = await supabase.from(table).update(record as any).eq('id', id).select().single();
  if (error) throw error;
  invalidateAdminCache(`table:${table}`); invalidateAdminCache('inventory:'); invalidateAdminCache('stats:');
  return data as T;
}

async function remove(table: string, id: string): Promise<void> {
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) throw error;
  invalidateAdminCache(`table:${table}`); invalidateAdminCache('inventory:'); invalidateAdminCache('stats:');
}

// ============================================
// 系列服务
// ============================================

export const seriesService = {
  getAll: () => getAll<Series>('series', { filters: { is_active: true }, orderBy: { column: 'sort_order' } }),
  // 与 countryService / productService 同名别名：只返回激活的系列（getAll 本身已按 is_active 过滤）
  getAllActive: () => getAll<Series>('series', { filters: { is_active: true }, orderBy: { column: 'sort_order' } }),
  getAllWithInactive: () => getAll<Series>('series', { orderBy: { column: 'sort_order' } }),
  getById: (id: string) => getById<Series>('series', id),
  create: (record: Partial<Series>) => create<Series>('series', record),
  update: (id: string, record: Partial<Series>) => update<Series>('series', id, record),
  delete: (id: string) => remove('series', id),
};

// ============================================
// 国家服务
// ============================================

export const countryService = {
  // 前台用：只返回激活的国家
  getAllActive: async (): Promise<Country[]> => {
    const { data, error } = await supabase
      .from('countries')
      .select('*')
      .eq('is_active', true)
      .order('sort_order');
    if (error) throw error;
    return (data || []) as Country[];
  },

  // 后台用：包含未激活的
  getAll: async (): Promise<Country[]> => {
    const { data, error } = await supabase
      .from('countries')
      .select('*')
      .order('sort_order');
    if (error) throw error;
    return (data || []) as Country[];
  },

  getByRegion: async (region: string): Promise<Country[]> => {
    const { data, error } = await supabase
      .from('countries')
      .select('*')
      .eq('region', region)
      .eq('is_active', true)
      .order('sort_order');
    if (error) throw error;
    return (data || []) as Country[];
  },

  getById: (id: string) => getById<Country>('countries', id),
  create: (record: Partial<Country>) => create<Country>('countries', record),
  update: (id: string, record: Partial<Country>) => update<Country>('countries', id, record),
  delete: (id: string) => remove('countries', id),

  // 更新到访次数
  incrementVisitCount: async (id: string): Promise<void> => {
    const country = await getById<Country>('countries', id);
    if (country) {
      await supabase
        .from('countries')
        .update({ visit_count: (country.visit_count || 0) + 1 })
        .eq('id', id);
    }
  },
};

// ============================================
// 产品服务
// ============================================

// 前台公开列（不含成本/供应商/进销存累计等敏感列）。
// 成本列收口见 supabase/migrations/20261225010000_products_cost_privacy.sql：
// anon/authenticated 均无敏感列 SELECT 权限，后台经 admin_product_costs RPC 读取。
export const PUBLIC_PRODUCT_COLUMNS =
  'id,series_id,country_id,code,name_cn,name_en,element,category,description,benefits,usage,xiaohongshu_url,image_url,gallery_urls,is_active,sort_order,created_at,series_code,group_name,narrative,alice_lab,specification,short_desc,alice_lab_diary,precautions,recommendation,accent_color,status,cover_image,scientific_name,price_5ml,price_10ml,price_15ml,price_30ml,price_50ml,price_60ml,price_100ml,price_250ml,price_500ml,price_1000ml,price_piece,extraction_method,related_countries,min_order_quantity,lab_diary,reference_effects,similar_products,purchase_url,member_discount,seo_title,seo_description,seo_keywords,fragrance_notes,appearance,shelf_life,net_weight,usage_scenarios,video_url,origin,origin_country,similar_ids,display_name,extraction_site,trial_size_ml,trial_price,detail_intro,is_compound,blend_formula,artifact_specs,ingredients,formulation,scent_pyramid';

const COST_COLUMNS = 'id, price, cost_per_liter, trial_cost, supplier_code, supplier_name, purchase_history, total_inbound_ml, total_sales_ml, remaining_ml, total_cost, total_revenue, total_profit, stock_quantity, stock_warning';
// 后台内部备注与成本列同属敏感列：经 admin_product_costs RPC 读取（migration 20261229000000），
// 不进 PUBLIC_PRODUCT_COLUMNS，前台永不可见。

type ProductCostRow = Record<string, any> & { id: string };

/** 后台读成本列：优先管理员 RPC（migration 执行后），未执行时回退直查（兼容期）。 */
async function fetchProductCosts(): Promise<Map<string, ProductCostRow>> {
  const rpc = await supabase.rpc('admin_product_costs');
  if (!rpc.error && Array.isArray(rpc.data)) {
    return new Map((rpc.data as ProductCostRow[]).map((r) => [r.id, r]));
  }
  // RPC 未含 admin_note（备注 migration 未执行）时回退直查；列不存在则再退回不含备注的直查，优雅降级
  const direct = await supabase.from('products').select(`${COST_COLUMNS}, admin_note`);
  if (direct.error || !direct.data) {
    const legacy = await supabase.from('products').select(COST_COLUMNS);
    if (legacy.error || !legacy.data) return new Map();
    return new Map((legacy.data as unknown as ProductCostRow[]).map((r) => [r.id, r]));
  }
  return new Map((direct.data as unknown as ProductCostRow[]).map((r) => [r.id, r]));
}

async function mergeProductCosts<T extends { id: string }>(rows: T[]): Promise<T[]> {
  if (!rows.length) return rows;
  const costs = await fetchProductCosts();
  if (!costs.size) return rows;
  return rows.map((r) => ({ ...r, ...(costs.get(r.id) || {}) }));
}

export const productService = {
  // 前台用：只返回上架的产品，带关联数据
  getAllActive: async (): Promise<Product[]> => {
    const { data, error } = await supabase
      .from('products')
      .select(`${PUBLIC_PRODUCT_COLUMNS}, series(*)`)
      .eq('is_active', true)
      .order('sort_order');
    if (error) throw error;
    return transformProducts(data || []);
  },

  // 按系列获取
  getBySeries: async (seriesCode: string): Promise<Product[]> => {
    // 先获取系列ID
    const { data: seriesData } = await supabase
      .from('series')
      .select('id')
      .eq('code', seriesCode)
      .single();

    if (!seriesData) return [];

    const { data, error } = await supabase
      .from('products')
      .select(`${PUBLIC_PRODUCT_COLUMNS}, series(*)`)
      .eq('is_active', true)
      .eq('series_id', seriesData.id)
      .order('sort_order');
    if (error) throw error;
    return transformProducts(data || []);
  },

  // 按国家获取关联产品（通过 countries.product_ids 匹配，不再用 country_id）
  getByCountry: async (countryId: string): Promise<Product[]> => {
    // 先查出该国家的 product_ids
    const { data: countryData } = await supabase
      .from('countries')
      .select('product_ids')
      .eq('id', countryId)
      .single();
    if (!countryData?.product_ids?.length) return [];

    const { data, error } = await supabase
      .from('products')
      .select(`${PUBLIC_PRODUCT_COLUMNS}, series(*)`)
      .eq('is_active', true)
      .in('id', countryData.product_ids)
      .order('sort_order');
    if (error) throw error;
    return transformProducts(data || []);
  },

  // 后台用：全部产品（含下架）— 轻量版（仅取仪表盘/库存管理需要的列，跳过 description/narrative 等大文本）
  getAll: async (): Promise<Product[]> => swrFetch('products:all', async () => {
    const costsPromise = fetchProductCosts();
    const { data, error } = await supabase
      .from('products')
      .select('id, code, name_cn, name_en, display_name, image_url, gallery_urls, is_active, series_id, sort_order, series(code, name_cn), price_10ml, price_30ml, price_50ml, price_100ml, price_piece, price_5ml, price_15ml, category, element, short_desc, benefits, usage, scientific_name, origin, specification, created_at')
      .order('sort_order');
    if (error) throw error;
    const costs = await costsPromise;
    const merged = ((data || []) as any[]).map((r) => ({ ...r, ...(costs.get(r.id) || {}) }));
    return merged.map(row => {
      // Supabase 多对一内嵌返回对象（类型推断为数组）：按对象取 code，行为与现行一致
      const series = row.series as unknown as { code?: SeriesCode; name_cn?: string } | undefined;
      return {
        ...row,
        series_code: series?.code || undefined,
        series: (series as unknown as Series) || undefined,
      };
    });
  }),

  // 全量版（含 description/narrative 等大文本）— 仅产品编辑/详情页使用
  getAllFull: async (): Promise<Product[]> => {
    const { data, error } = await supabase
      .from('products')
      .select(`${PUBLIC_PRODUCT_COLUMNS}, series(*)`)
      .order('sort_order');
    if (error) throw error;
    return transformProducts(await mergeProductCosts((data || []) as any[]));
  },

  getById: async (id: string): Promise<Product | null> => {
    const { data, error } = await supabase
      .from('products')
      .select(`${PUBLIC_PRODUCT_COLUMNS}, series(*)`)
      .eq('id', id)
      .single();
    if (error) return null;
    const transformed = transformProducts(await mergeProductCosts([data as any]));
    return transformed[0] || null;
  },

  create: async (record: Partial<Product>): Promise<Product> => {
    const { data, error } = await supabase.from('products').insert(record as any)
      .select(`${PUBLIC_PRODUCT_COLUMNS}, series(*)`).single();
    if (error) throw error;
    invalidateAdminCache('products:'); invalidateAdminCache('inventory:');
    return transformProducts([data as any])[0];
  },
  update: async (id: string, record: Partial<Product>): Promise<Product> => {
    const { data, error } = await supabase.from('products').update(record as any).eq('id', id)
      .select(`${PUBLIC_PRODUCT_COLUMNS}, series(*)`).single();
    if (error) throw error;
    invalidateAdminCache('products:'); invalidateAdminCache('inventory:');
    return transformProducts([data as any])[0];
  },
  delete: async (id: string) => { await remove('products', id); invalidateAdminCache('products:'); invalidateAdminCache('inventory:'); },

  // 批量上架/下架：检查 error 并返回实际更新行数（旧版吞错，失败也报成功）
  bulkUpdateStatus: async (ids: string[], isActive: boolean): Promise<number> => {
    if (ids.length === 0) return 0;
    const { data, error } = await supabase
      .from('products')
      .update({ is_active: isActive })
      .in('id', ids)
      .select('id');
    if (error) throw error;
    invalidateAdminCache('products:'); invalidateAdminCache('inventory:');
    return (data || []).length;
  },

  // 批量导入
  bulkCreate: async (records: Partial<Product>[]): Promise<Product[]> => {
    const { data, error } = await supabase
      .from('products')
      .insert(records)
      .select(`${PUBLIC_PRODUCT_COLUMNS}, series(*)`);
    if (error) throw error;
    invalidateAdminCache('products:'); invalidateAdminCache('inventory:');
    return transformProducts(data || []);
  },
};

// ============================================
// 海报/Banner 服务
// ============================================

export const bannerService = {
  getByPosition: async (position: string): Promise<Banner[]> => {
    const { data, error } = await supabase
      .from('banners')
      .select('*')
      .eq('position', position)
      .eq('is_active', true)
      .order('sort_order');
    if (error) throw error;
    return (data || []) as Banner[];
  },

  getAll: () => getAll<Banner>('banners', { orderBy: { column: 'sort_order' } }),
  getById: (id: string) => getById<Banner>('banners', id),
  create: (record: Partial<Banner>) => create<Banner>('banners', record),
  update: (id: string, record: Partial<Banner>) => update<Banner>('banners', id, record),
  delete: (id: string) => remove('banners', id),
};

// ============================================
// 网站文字服务
// ============================================

export const siteTextService = {
  getAll: () => getAll<SiteText>('site_texts'),
  getByPage: async (page: string): Promise<SiteText[]> => {
    const { data, error } = await supabase
      .from('site_texts')
      .select('*')
      .eq('page', page)
      .order('key');
    if (error) throw error;
    return (data || []) as SiteText[];
  },
  getByKey: async (key: string): Promise<SiteText | null> => {
    const { data, error } = await supabase
      .from('site_texts')
      .select('*')
      .eq('key', key)
      .single();
    if (error) return null;
    return data as SiteText;
  },
  upsert: async (key: string, value: string, page: string, description?: string): Promise<SiteText> => {
    // 先尝试更新
    const { data: existing } = await supabase
      .from('site_texts')
      .select('id')
      .eq('key', key)
      .single();

    if (existing) {
      return update<SiteText>('site_texts', existing.id, { value, description, page });
    }
    return create<SiteText>('site_texts', { key, value, description, page });
  },
  update: (id: string, record: Partial<SiteText>) => update<SiteText>('site_texts', id, record),
  delete: (id: string) => remove('site_texts', id),
};

// ============================================
// 首页推荐服务
// ============================================

export const recommendService = {
  getActive: async (): Promise<HomeRecommend[]> => {
    const { data, error } = await supabase
      .from('home_recommends')
      .select('*')
      .eq('is_active', true)
      .order('sort_order');
    if (error) throw error;
    return (data || []) as HomeRecommend[];
  },
  getAll: () => getAll<HomeRecommend>('home_recommends', { orderBy: { column: 'sort_order' } }),
  create: (record: Partial<HomeRecommend>) => create<HomeRecommend>('home_recommends', record),
  update: (id: string, record: Partial<HomeRecommend>) => update<HomeRecommend>('home_recommends', id, record),
  delete: (id: string) => remove('home_recommends', id),
};

// ============================================
// 进货/销售记录服务
// ============================================

export const purchaseService = {
  getByProduct: (productId: string) => getAll<PurchaseRecord>('purchase_records', { 
    filters: { product_id: productId },
    orderBy: { column: 'purchase_date', ascending: false }
  }),
  getAll: () => getAll<PurchaseRecord>('purchase_records', { orderBy: { column: 'purchase_date', ascending: false } }),
  create: (record: Partial<PurchaseRecord>) => create<PurchaseRecord>('purchase_records', record),
  update: (id: string, record: Partial<PurchaseRecord>) => update<PurchaseRecord>('purchase_records', id, record),
  delete: (id: string) => remove('purchase_records', id),

  /** Dashboard 专用：只查 3 列算总成本和待报销数，不拉全量 */
  getDashboardStats: async (): Promise<{ totalCost: number; pendingReimburse: number }> => swrFetch('stats:purchase', async () => {
    const { data, error } = await supabase
      .from('purchase_records')
      .select('volume_ml, unit_cost, total_cost, reimbursed');
    if (error) throw error;
    let totalCost = 0, pendingReimburse = 0;
    for (const r of (data || [])) {
      const cost = Number(r.total_cost) || (Number(r.volume_ml) || 0) * (Number(r.unit_cost) || 0);
      totalCost += cost;
      // 与报销页保持一致：金额为 0 的记录不计入待报销
      if (!r.reimbursed && cost > 0) pendingReimburse++;
    }
    return { totalCost, pendingReimburse };
  }),
};

export const salesService = {
  getByProduct: (productId: string) => getAll<SalesRecord>('sales_records', { 
    filters: { product_id: productId },
    orderBy: { column: 'sale_date', ascending: false }
  }),
  getAll: () => getAll<SalesRecord>('sales_records', { orderBy: { column: 'sale_date', ascending: false } }),
  create: (record: Partial<SalesRecord>) => create<SalesRecord>('sales_records', record),
  update: (id: string, record: Partial<SalesRecord>) => update<SalesRecord>('sales_records', id, record),
  delete: (id: string) => remove('sales_records', id),

  /** Dashboard 专用：只查 total_amount 列算总销售额 */
  getDashboardStats: async (): Promise<{ totalRevenue: number }> => swrFetch('stats:sales', async () => {
    const { data, error } = await supabase
      .from('sales_records')
      .select('total_amount');
    if (error) throw error;
    const totalRevenue = (data || []).reduce((s: number, r: any) => s + (Number(r.total_amount) || 0), 0);
    return { totalRevenue };
  }),
};

// ============================================
// 库存/利润汇总
// ============================================

export const inventoryService = {
  getProductSummary: async (productId: string): Promise<ProductInventory | null> => {
    const [allPurchasesRes, allSalesRes, product] = await Promise.all([
      supabase.from('purchase_records').select('volume_ml, unit_cost, total_cost').eq('product_id', productId),
      supabase.from('sales_records').select('volume_ml, sale_price, total_amount').eq('product_id', productId),
      productService.getById(productId),
    ]);

    const allPurchases = allPurchasesRes.data || [];
    const allSales = allSalesRes.data || [];

    const totalPurchased = allPurchases.reduce((s, r) => s + (Number(r.volume_ml) || 0), 0);
    const totalSold = allSales.reduce((s, r) => s + (Number(r.volume_ml) || 0), 0);
    const totalCost = allPurchases.reduce((s, r) => s + (Number(r.total_cost) || ((Number(r.volume_ml) || 0) * (Number(r.unit_cost) || 0))), 0);
    const totalRevenue = allSales.reduce((s, r) => s + (Number(r.total_amount) || 0), 0);

    return {
      product_id: productId,
      product_name: product?.name_cn || '',
      total_purchased_ml: totalPurchased,
      total_sold_ml: totalSold,
      current_stock_ml: totalPurchased - totalSold,
      total_cost: totalCost,
      total_revenue: totalRevenue,
      total_profit: totalRevenue - totalCost,
    };
  },

  getAllSummaries: async (products?: Product[]): Promise<ProductInventory[]> => swrFetch('inventory:summaries', async () => {
    // 接受已有产品列表（调用方已获取），避免重复 productService.getAll()
    const prods = products || await productService.getAll();
    const [purchasesRes, salesRes] = await Promise.all([
      supabase.from('purchase_records').select('product_id, volume_ml, unit_cost, total_cost'),
      supabase.from('sales_records').select('product_id, volume_ml, sale_price, total_amount'),
    ]);

    const allPurchases = purchasesRes.data || [];
    const allSales = salesRes.data || [];

    // 按 product_id 汇总
    const purchaseMap = new Map<string, { totalMl: number; totalCost: number }>();
    for (const r of allPurchases) {
      const pid = r.product_id;
      if (!purchaseMap.has(pid)) purchaseMap.set(pid, { totalMl: 0, totalCost: 0 });
      const entry = purchaseMap.get(pid)!;
      entry.totalMl += Number(r.volume_ml) || 0;
      entry.totalCost += Number(r.total_cost) || ((Number(r.volume_ml) || 0) * (Number(r.unit_cost) || 0));
    }

    const salesMap = new Map<string, { totalMl: number; totalRevenue: number }>();
    for (const r of allSales) {
      const pid = r.product_id;
      if (!salesMap.has(pid)) salesMap.set(pid, { totalMl: 0, totalRevenue: 0 });
      const entry = salesMap.get(pid)!;
      entry.totalMl += Number(r.volume_ml) || 0;
      entry.totalRevenue += Number(r.total_amount) || 0;
    }

    return prods.map(p => {
      const pur = purchaseMap.get(p.id) || { totalMl: 0, totalCost: 0 };
      const sal = salesMap.get(p.id) || { totalMl: 0, totalRevenue: 0 };
      return {
        product_id: p.id,
        product_name: p.name_cn,
        total_purchased_ml: pur.totalMl,
        total_sold_ml: sal.totalMl,
        current_stock_ml: pur.totalMl - sal.totalMl,
        total_cost: pur.totalCost,
        total_revenue: sal.totalRevenue,
        total_profit: sal.totalRevenue - pur.totalCost,
      };
    });
  }),
};

export const dictService = {
  getByType: async (type: string): Promise<DictItem[]> => swrFetch(`dict:${type}`, async () => {
    const { data, error } = await supabase
      .from('dict_items')
      .select('*')
      .eq('dict_type', type)
      .eq('is_active', true)
      .order('sort_order');
    if (error) throw error;
    return (data || []) as DictItem[];
  }),
  /** 获取指定系列下的子分类 */
  getSubcategoriesBySeries: async (seriesId: string): Promise<DictItem[]> => {
    const { data, error } = await supabase
      .from('dict_items')
      .select('*')
      .eq('dict_type', 'subcategory')
      .eq('parent_id', seriesId)
      .eq('is_active', true)
      .order('sort_order');
    if (error) throw error;
    return (data || []) as DictItem[];
  },
  getAllTypes: async (): Promise<string[]> => {
    const { data, error } = await supabase
      .from('dict_items')
      .select('dict_type');
    if (error) throw error;
    return [...new Set((data || []).map(d => d.dict_type))];
  },
  getAll: () => getAll<DictItem>('dict_items', { orderBy: { column: 'dict_type' } }),
  create: (record: Partial<DictItem>) => create<DictItem>('dict_items', record),
  update: (id: string, record: Partial<DictItem>) => update<DictItem>('dict_items', id, record),
  delete: (id: string) => remove('dict_items', id),
};

// ============================================
// 用户/权限服务
// ============================================

export const userService = {
  _cache: null as { data: AdminUser[]; ts: number } | null,
  getAll: async () => {
    // 5 分钟内存缓存 — InventoryManage 多个 Tab 重复调用时可复用
    const now = Date.now();
    if (userService._cache && (now - userService._cache.ts) < 5 * 60 * 1000) {
      return userService._cache.data;
    }
    const data = await getAll<AdminUser>('admin_users', { orderBy: { column: 'created_at', ascending: false } });
    userService._cache = { data, ts: now };
    return data;
  },
  getById: (id: string) => getById<AdminUser>('admin_users', id),
  create: (record: Partial<AdminUser>) => create<AdminUser>('admin_users', record),
  update: (id: string, record: Partial<AdminUser>) => update<AdminUser>('admin_users', id, record),
  delete: (id: string) => remove('admin_users', id),
};

// ============================================
// 数据转换辅助函数
// ============================================

function transformProducts(rawData: any[]): Product[] {
  return (rawData || []).map(row => ({
    ...row,
    // 确保 benefits 和 gallery_urls 是数组
    benefits: Array.isArray(row.benefits) ? row.benefits : (row.benefits ? JSON.parse(row.benefits) : []),
    gallery_urls: Array.isArray(row.gallery_urls) ? row.gallery_urls : (row.gallery_urls ? JSON.parse(row.gallery_urls) : []),
    similar_ids: Array.isArray(row.similar_ids) ? row.similar_ids : (row.similar_ids ? JSON.parse(row.similar_ids) : []),
    // 展开关联数据（Supabase 返回的是表名 countries，映射到接口字段 country）
    series: row.series || undefined,
    country: row.countries || row.country || undefined,   // ← 兼容两种返回格式
  }));
}

function transformCountries(rawData: any[]): Country[] {
  return (rawData || []).map(row => ({
    ...row,
    // 确保 gallery_urls 是数组
    gallery_urls: Array.isArray(row.gallery_urls) ? row.gallery_urls : (row.gallery_urls ? JSON.parse(row.gallery_urls) : []),
  }));
}

// ============================================
// 产品评价服务
// ============================================

import type { Review } from './database.types';

interface ReviewQueryOptions {
  page?: number;
  pageSize?: number;
  approved?: boolean;       // undefined = 全部, true = 仅已审核, false = 仅未审核
  productCode?: string;
}

export const reviewService = {
  /** 待审核评价计数（看板待办用；旧口径只数第一页 15 条且用旧字段 is_approved） */
  countPending: async (): Promise<number> => {
    const { count, error } = await supabase
      .from('reviews')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending');
    if (error) throw error;
    return count || 0;
  },

  /** 获取已审核评价（前台展示用） */
  getApproved: async (productCode?: string): Promise<Review[]> => {
    let query = supabase
      .from('reviews')
      .select('*')
      .eq('status', 'approved')
      .order('created_at', { ascending: false });
    if (productCode) query = query.eq('product_code', productCode);
    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as Review[];
  },

  /** 分页获取全部评价（后台管理用） */
  getAll: async (options: ReviewQueryOptions = {}): Promise<{ data: Review[]; total: number }> => {
    const { page = 1, pageSize = 15, approved, productCode } = options;
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = supabase
      .from('reviews')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, to);

    if (approved !== undefined) query = query.eq('status', approved ? 'approved' : 'pending');
    if (productCode) query = query.eq('product_code', productCode);

    const { data, error, count } = await query;
    if (error) throw error;
    return { data: (data || []) as Review[], total: count || 0 };
  },

  /** 提交新评价（待审核）。不使用 RETURNING：RLS 下匿名可插入 pending
      但只能读取 approved，带回读的插入会被策略拒绝。 */
  submit: async (record: Partial<Review>): Promise<Review> => {
    const payload = { ...record, status: 'pending', is_approved: false };
    const { error } = await supabase.from('reviews').insert(payload as any);
    if (error) throw error;
    return payload as Review;
  },

  /** 设置审核状态 */
  setApproved: async (id: string, approved: boolean): Promise<void> => {
    const { error } = await supabase
      .from('reviews')
      .update({ status: approved ? 'approved' : 'rejected' })
      .eq('id', id);
    if (error) throw error;
  },

  /** 批量设置审核状态 */
  bulkSetApproved: async (ids: string[], approved: boolean): Promise<void> => {
    const { error } = await supabase
      .from('reviews')
      .update({ status: approved ? 'approved' : 'rejected' })
      .in('id', ids);
    if (error) throw error;
  },

  /** 增加有帮助次数 */
  incrementHelpful: async (id: string): Promise<void> => {
    const { error } = await supabase.rpc('increment_helpful', { review_id: id });
    if (error) {
      // 如果 RPC 不存在，降级为直接更新
      const { error: updateError } = await supabase
        .from('reviews')
        .update({ helpful: supabase.rpc('get_helpful', { review_id: id }) as any })
        .eq('id', id);
      if (updateError) console.warn('[reviewService] incrementHelpful failed', updateError);
    }
  },

  /** 删除评价 */
  delete: (id: string) => remove('reviews', id),

  /** 批量删除 */
  bulkDelete: async (ids: string[]): Promise<void> => {
    const { error } = await supabase.from('reviews').delete().in('id', ids);
    if (error) throw error;
  },
};

// ============================================
// 其他收支记录服务
// ============================================

export const financeRecordService = {
  getAll: () => getAll<FinanceRecord>('finance_records', { orderBy: { column: 'record_date', ascending: false } }),
  create: (record: Partial<FinanceRecord>) => create<FinanceRecord>('finance_records', record),
  update: (id: string, record: Partial<FinanceRecord>) => update<FinanceRecord>('finance_records', id, record),
  delete: (id: string) => remove('finance_records', id),

  /** Dashboard 专用：只查 3 列算收支汇总和待报销数 */
  getDashboardStats: async (): Promise<{
    totalIncome: number; totalExpense: number; pendingReimburse: number;
  }> => swrFetch('stats:finance', async () => {
    const { data, error } = await supabase
      .from('finance_records')
      .select('record_type, amount, reimbursed');
    if (error) throw error;
    let totalIncome = 0, totalExpense = 0, pendingReimburse = 0;
    for (const r of (data || [])) {
      const amt = Number(r.amount) || 0;
      if (r.record_type === 'income' || r.record_type === 'other_income') {
        totalIncome += amt;
      } else {
        totalExpense += amt;
        if (!r.reimbursed) pendingReimburse++;
      }
    }
    return { totalIncome, totalExpense, pendingReimburse };
  }),
};

// ============================================
// 数据库初始化
// ============================================
// NOTE: The former service_role client that lived here was removed
// (2026-12-25 security remediation). Privileged keys must never ship
// in frontend code; admin writes go through the shared client and are
// authorised by Supabase Auth + RLS policies (see supabase/migrations).

export async function initDatabaseSchema() {
  // Schema is stable — columns already exist in production.
  // Skip all exec_sql RPC calls (which don't exist) and their noisy fallback inserts.
  console.log('Schema init skipped (columns already exist)');
}

import { supabase } from './supabase';

/**
 * 库存批次 / COA / MSDS（2026-12-29，蓝图 §3.3 + 补漏 §3 批次追溯）。
 * migration 20261229030000 未执行时全部优雅降级：后台提示未就绪、
 * 前台溯源显示「整理中」、发货不写 batch_trace，绝不伪造 COA 编号。
 */

export interface ProductBatch {
  id: string;
  product_id: string;
  batch_no: string;
  production_date: string | null;
  expiry_date: string | null;
  quantity_ml: number | null;
  quantity_pieces: number | null;
  remaining_ml: number | null;
  remaining_pieces: number | null;
  status: 'active' | 'quarantine' | 'expired' | 'depleted';
  coa_url: string | null;
  coa_file_name: string | null;
  msds_url: string | null;
  msds_file_name: string | null;
  is_public: boolean;
  note: string | null;
  created_at: string;
}

export interface PublicBatch {
  batch_no: string;
  production_date: string | null;
  expiry_date: string | null;
  coa_url: string | null;
  coa_file_name: string | null;
  msds_url: string | null;
  msds_file_name: string | null;
}

export const BATCH_STATUS_LABEL: Record<ProductBatch['status'], string> = {
  active: '在售', quarantine: '隔离冻结', expired: '已过期', depleted: '已售罄',
};

/** 临期分级：过期红 / ≤90 天红 / ≤180 天黄 / 正常绿 / 无效期灰（蓝图 §3.3：6 个月黄、3 个月红）。 */
export type ExpiryLevel = 'expired' | 'critical' | 'warning' | 'ok' | 'unknown';
export function expiryLevel(expiryDate: string | null | undefined, now = new Date()): { level: ExpiryLevel; days: number | null } {
  if (!expiryDate) return { level: 'unknown', days: null };
  const days = Math.ceil((new Date(expiryDate + 'T23:59:59').getTime() - now.getTime()) / 86400000);
  if (days < 0) return { level: 'expired', days };
  if (days <= 90) return { level: 'critical', days };
  if (days <= 180) return { level: 'warning', days };
  return { level: 'ok', days };
}

/** FEFO：有效期最早先出（无有效期排最后），同效期生产日期早者先。 */
export function fefoSort<T extends { expiry_date: string | null; production_date: string | null }>(rows: T[]): T[] {
  return [...rows].sort((a, b) =>
    (a.expiry_date || '9999-12-31').localeCompare(b.expiry_date || '9999-12-31') ||
    (a.production_date || '9999-12-31').localeCompare(b.production_date || '9999-12-31'));
}

/**
 * 库存统一口径（明示双轨关系）：
 * - stock_quantity = 成品件数库存（礼盒/单件/已分装瓶数），前台件数可售看它；
 * - remaining_ml = 原料/散装 ml 台账（进货 ml − 销售 ml），分装类可售看它；
 * - 任一 >0 即可售（hasSellableStock）；双 0 = 未录入或真无货，只作提示不进待办红点；
 * - 单轨有货另一轨为 0 是正常形态（礼盒只有件数、散装只有 ml），不算异常。
 */
export function stockBasis(p: { stock_quantity?: number | null; remaining_ml?: number | null }) {
  const pieces = Number(p.stock_quantity ?? 0);
  const ml = Number(p.remaining_ml ?? 0);
  const sellable = pieces > 0 || ml > 0;
  const basis = pieces > 0 && ml > 0 ? '件数+ml 双轨'
    : pieces > 0 ? '件数轨' : ml > 0 ? 'ml 轨' : '双轨均 0（未录入或无货）';
  return { pieces, ml, sellable, basis };
}

/** 前台公开批次（RPC，只回已公开在售批次元数据）；migration 未执行返回 []。 */
export async function fetchPublicBatches(code: string): Promise<PublicBatch[]> {
  try {
    const { data, error } = await supabase.rpc('public_batches_by_code', { p_code: code });
    if (error || !Array.isArray(data)) return [];
    return data as PublicBatch[];
  } catch { return []; }
}

/** 后台批次全量（含商品编码/名，客户端拼）；表未就绪返回 error 供页面提示。 */
export async function fetchAdminBatches(): Promise<{ rows: ProductBatch[]; error: string | null }> {
  const { data, error } = await supabase
    .from('product_batches').select('*')
    .order('expiry_date', { ascending: true, nullsFirst: false }).limit(1000);
  if (error) return { rows: [], error: error.message };
  return { rows: (data || []) as ProductBatch[], error: null };
}

/**
 * 发货时按 FEFO 为订单行指派批次并写 orders.batch_trace（追溯预留落地）。
 * 尽力而为：无批次数据/migration 未执行静默跳过，绝不阻断发货。
 * 不扣减批次余量（余量口径与件数/ml 双轨未统一前只记录不扣，避免账实更乱）。
 */
export async function assignBatchTrace(
  orderId: string,
  items: { code: string; qty: number }[],
): Promise<{ code: string; batch_no: string; expiry_date: string | null; qty: number }[]> {
  try {
    const codes = [...new Set(items.map((i) => i.code).filter(Boolean))];
    if (!codes.length) return [];
    const { data: prods } = await supabase.from('products').select('id, code').in('code', codes);
    if (!prods?.length) return [];
    const idToCode = new Map(prods.map((p: any) => [p.id, p.code]));
    const { data: batches, error } = await supabase
      .from('product_batches').select('*')
      .in('product_id', prods.map((p: any) => p.id))
      .eq('status', 'active');
    if (error || !batches?.length) return [];
    const trace: { code: string; batch_no: string; expiry_date: string | null; qty: number; assigned_at: string }[] = [];
    for (const item of items) {
      const mine = fefoSort((batches as ProductBatch[]).filter(
        (b) => idToCode.get(b.product_id) === item.code && expiryLevel(b.expiry_date).level !== 'expired'));
      if (mine[0]) trace.push({
        code: item.code, batch_no: mine[0].batch_no,
        expiry_date: mine[0].expiry_date, qty: item.qty,
        assigned_at: new Date().toISOString(),
      });
    }
    if (trace.length) {
      await supabase.from('orders').update({ batch_trace: trace }).eq('id', orderId);
    }
    return trace;
  } catch { return []; }
}

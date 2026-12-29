import { supabase } from './supabase';

/**
 * 分销双轨（2026-12-29，蓝图 §5）：一层联盟佣金 + 代理批发，一单只走一轨。
 * 归因：推广链接 ?ref=CODE（30 天窗口，最后触点）< 结账填码（意图更明确，优先）。
 * migration 未执行时所有调用静默降级，绝不阻断结账。
 */
const REF_KEY = 'unio_ref_code';
const REF_EXP_KEY = 'unio_ref_exp';
const ATTRIBUTION_DAYS = 30;

export interface PromoResult {
  kind: 'affiliate' | 'wholesale';
  code: string;
  discountRate?: number;
  moqQty?: number;
  moqAmount?: number;
}

/** 进站捕获推广链接参数（?ref= 或 hash 内 ?ref=），存 30 天 */
export function captureRefFromUrl(): void {
  try {
    const fromSearch = new URLSearchParams(window.location.search).get('ref');
    const hashQ = window.location.hash.split('?')[1] || '';
    const fromHash = new URLSearchParams(hashQ).get('ref');
    const code = (fromSearch || fromHash || '').trim().toUpperCase();
    if (!code || code.length > 40) return;
    localStorage.setItem(REF_KEY, code);
    localStorage.setItem(REF_EXP_KEY, String(Date.now() + ATTRIBUTION_DAYS * 86400000));
  } catch { /* noop */ }
}

export function storedRefCode(): string | null {
  try {
    const exp = Number(localStorage.getItem(REF_EXP_KEY) || 0);
    if (!exp || Date.now() > exp) return null;
    return localStorage.getItem(REF_KEY) || null;
  } catch { return null; }
}

/** 校验推广码/批发码；无效或 migration 未执行返回 null */
export async function validatePromoCode(code: string): Promise<PromoResult | null> {
  const c = code.trim().toUpperCase();
  if (!c) return null;
  try {
    const { data, error } = await supabase.rpc('validate_promo_code', { p_code: c });
    if (error || !Array.isArray(data) || data.length === 0) return null;
    const r = data[0] as any;
    return {
      kind: r.kind === 'wholesale' ? 'wholesale' : 'affiliate',
      code: r.code,
      discountRate: r.discount_rate != null ? Number(r.discount_rate) : undefined,
      moqQty: r.moq_qty != null ? Number(r.moq_qty) : undefined,
      moqAmount: r.moq_amount != null ? Number(r.moq_amount) : undefined,
    };
  } catch { return null; }
}

/** 下单后佣金落账（批发单服务端拒绝计佣；疑似自购标记作废） */
export async function recordCommission(orderId: string, code: string, buyerContact: string): Promise<void> {
  try {
    await supabase.rpc('record_commission', {
      p_order_id: orderId, p_code: code, p_buyer_contact: buyerContact,
    });
  } catch { /* 降级：不阻断订单 */ }
}

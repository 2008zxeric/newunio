import { supabase } from './supabase';

/**
 * 优惠券（2026-12-29）：满减/折扣/免邮三类，币种限定（USD 券只用美国市场、
 * CNY 券只用中国市场）。防叠加规则：一单限用一张；不可与批发价叠加；
 * 可与联盟推广码同用（佣金按优惠后实付计）。
 * 校验/核销走 security definer RPC，匿名只拿校验结果，看不到券库与台账。
 * migration 20261229040000 未执行时校验返回 null（提示未开通），绝不阻断结账。
 */
export type CouponKind = 'amount_off' | 'percent_off' | 'free_shipping';

export interface CouponResult {
  code: string;
  kind: CouponKind;
  currency: 'USD' | 'CNY';
  /** 商品抵扣额（券币种；免邮券为 0） */
  discountAmount: number;
  freeShipping: boolean;
  minAmount: number;
  /** 券面值：满减=减免额，折扣=百分比（10=9折），免邮=0 */
  value: number;
}

export const COUPON_REASON_LABEL: Record<string, { zh: string; en: string }> = {
  not_found: { zh: '券码无效或已停用', en: 'Coupon invalid or inactive' },
  currency_mismatch: { zh: '此券不适用于当前市场币种', en: 'Coupon not valid for this market currency' },
  not_started: { zh: '此券尚未到可用时间', en: 'Coupon not yet active' },
  expired: { zh: '此券已过期', en: 'Coupon expired' },
  below_min: { zh: '未达到使用门槛', en: 'Below the coupon minimum' },
  usage_exhausted: { zh: '此券已被领完/用完', en: 'Coupon fully redeemed' },
  per_user_limit: { zh: '您已达到此券每人限用次数', en: 'Per-person limit reached for this coupon' },
};

export type CouponValidateOutcome =
  | { ok: true; coupon: CouponResult }
  | { ok: false; reason: string; minAmount?: number }
  | { ok: false; reason: 'unavailable' }; // RPC 未就绪（migration 未执行）

/** 结账校验：subtotal 为商品额（券币种）；contact 已知时传（每人限次预检） */
export async function validateCoupon(
  code: string, currency: 'USD' | 'CNY', subtotal: number, contact?: string,
): Promise<CouponValidateOutcome> {
  const c = code.trim().toUpperCase();
  if (!c) return { ok: false, reason: 'not_found' };
  try {
    const { data, error } = await supabase.rpc('validate_coupon', {
      p_code: c, p_currency: currency, p_subtotal: subtotal,
      p_contact: contact?.trim() ? contact.trim() : null,
    });
    if (error || !Array.isArray(data) || data.length === 0) return { ok: false, reason: 'unavailable' };
    const r = data[0] as any;
    if (!r.ok) return { ok: false, reason: String(r.reason || 'not_found'), minAmount: Number(r.min_amount || 0) };
    return {
      ok: true,
      coupon: {
        code: r.code,
        kind: r.kind as CouponKind,
        currency: r.currency as 'USD' | 'CNY',
        discountAmount: Number(r.discount_amount || 0),
        freeShipping: !!r.free_shipping,
        minAmount: Number(r.min_amount || 0),
        value: Number(r.value || 0),
      },
    };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

/** 下单后核销落账（一单一券幂等；服务端复算抵扣，失败不阻断订单） */
export async function redeemCoupon(args: {
  code: string; orderId: string; contact: string;
  currency: 'USD' | 'CNY'; subtotal: number; shippingSaved?: number;
}): Promise<void> {
  try {
    await supabase.rpc('redeem_coupon', {
      p_code: args.code, p_order_id: args.orderId, p_contact: args.contact,
      p_currency: args.currency, p_subtotal: args.subtotal,
      p_shipping_saved: args.shippingSaved || 0,
    });
  } catch { /* 降级：后台核销记录缺失可人工补，订单不受影响 */ }
}

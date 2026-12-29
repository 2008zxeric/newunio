import { supabase } from './supabase';

/**
 * 轻量漏斗埋点（batch 3, 2026-12-17）
 * 隐私口径：只记事件名/产品 code/数量/金额/语言 + 随机 session id。
 * 不记 IP、UA、邮箱、姓名、联系方式。session id 存 sessionStorage，
 * 关标签页即消失，不做跨站/长期追踪。
 * 写入失败静默（埋点永不阻塞购物路径）。RLS：anon 只可 insert，不可读。
 */
export type FunnelEvent =
  | 'product_view'
  | 'add_to_cart'
  | 'checkout_start'
  | 'order_paid'
  | 'waitlist_submit'
  | 'offline_order_submit'
  | 'ai_consult_start'
  | 'ai_formula_complete'
  | 'ai_add_set'
  | 'paypal_error';

const SESSION_KEY = 'unio_funnel_session';

function sessionId(): string | null {
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : Math.random().toString(36).slice(2) + Date.now().toString(36);
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

// 防 React StrictMode 双触发 / 快速重开同一产品刷量：同事件同 code 2 秒内只记一次
const lastSent = new Map<string, number>();

export function track(
  event: FunnelEvent,
  opts: { productCode?: string; qty?: number; valueUsd?: number } = {}
): void {
  try {
    const dedupeKey = `${event}:${opts.productCode || ''}`;
    const now = Date.now();
    // checkout_start 30 秒内只记一次：反复开关结算抽屉不刷量（2026-12-22 实测同会话 5 秒内重复 2 次）
    const dedupeMs = event === 'checkout_start' || event === 'paypal_error' ? 30000 : 2000;
    if (event === 'product_view' || event === 'checkout_start' || event === 'paypal_error') {
      if (now - (lastSent.get(dedupeKey) || 0) < dedupeMs) return;
      lastSent.set(dedupeKey, now);
    }
    const lang =
      typeof document !== 'undefined'
        ? document.documentElement.getAttribute('data-lang') || undefined
        : undefined;
    // fire-and-forget：不 await，不抛错
    supabase
      .from('analytics_events')
      .insert({
        event,
        product_code: opts.productCode?.slice(0, 64) || null,
        session_id: sessionId(),
        qty: opts.qty != null ? Math.max(0, Math.min(999, Math.round(opts.qty))) : null,
        value_usd:
          opts.valueUsd != null && Number.isFinite(opts.valueUsd)
            ? Math.round(opts.valueUsd * 100) / 100
            : null,
        lang: lang?.slice(0, 8) || null,
      })
      .then(
        () => {},
        () => {}
      );
  } catch {
    /* 埋点失败绝不影响购物 */
  }
}

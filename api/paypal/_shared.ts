/**
 * PayPal 服务端共享层（仅 Vercel Serverless，绝不进前端 bundle）。
 *
 * 环境变量（Vercel Production）：
 *   PAYPAL_CLIENT_SECRET       必填，Live App「unioaroma」Secret（绝不写代码/日志）
 *   PAYPAL_WEBHOOK_ID          必填，PayPal 后台创建 Webhook 后生成
 *   PAYPAL_CLIENT_ID           可选，缺省用代码内已上线新 Live ID（公开标识符）
 *   PAYPAL_API_BASE            可选，缺省 https://api-m.paypal.com（沙盒填 https://api-m.sandbox.paypal.com）
 *   SUPABASE_SERVICE_ROLE_KEY  写库用；未填则 webhook 只验签+日志优雅降级
 *   SUPABASE_URL               可选，缺省生产项目 URL
 * 未配置 secret 时各接口返回 503 人话错误，结账不受影响。
 */

// 已上线新商家 Live App 的 Client ID（公开标识符，与前端 PayPalCheckoutButton 一致）
const FALLBACK_CLIENT_ID =
  'BAAdTwUxX8JBeHkQmX7BftuU7TtR27LIbLboiDnUcjuVQO3tSWocyWBIqgYuCSkCZhziQ7OINwsz1i_fRo';
const FALLBACK_SUPABASE_URL = 'https://xuicjydgtoltdhkbqoju.supabase.co';

export interface PayPalConfig {
  clientId: string;
  clientSecret: string;
  webhookId: string;
  apiBase: string;
  supabaseUrl: string;
  serviceRoleKey: string;
}

export function paypalConfig(): { cfg: PayPalConfig | null; missing: string[] } {
  const missing: string[] = [];
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET || '';
  const webhookId = process.env.PAYPAL_WEBHOOK_ID || '';
  if (!clientSecret) missing.push('PAYPAL_CLIENT_SECRET');
  if (!webhookId) missing.push('PAYPAL_WEBHOOK_ID');
  if (missing.length) return { cfg: null, missing };
  return {
    missing,
    cfg: {
      clientId: process.env.PAYPAL_CLIENT_ID || FALLBACK_CLIENT_ID,
      clientSecret,
      webhookId,
      apiBase: (process.env.PAYPAL_API_BASE || 'https://api-m.paypal.com').replace(/\/$/, ''),
      supabaseUrl: (process.env.SUPABASE_URL || FALLBACK_SUPABASE_URL).replace(/\/$/, ''),
      serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    },
  };
}

// ---- OAuth token 缓存（模块级，冷启动失效可接受） ----
let tokenCache: { token: string; expiresAt: number } | null = null;

export async function paypalAccessToken(cfg: PayPalConfig): Promise<string> {
  if (tokenCache && Date.now() < tokenCache.expiresAt - 60_000) return tokenCache.token;
  const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64');
  const resp = await fetch(`${cfg.apiBase}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!resp.ok) throw new Error(`PayPal OAuth 失败 HTTP ${resp.status}`);
  const data: any = await resp.json();
  tokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
  };
  return tokenCache.token;
}

export async function paypalApi(cfg: PayPalConfig, path: string, init?: RequestInit): Promise<any> {
  const token = await paypalAccessToken(cfg);
  const resp = await fetch(`${cfg.apiBase}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const text = await resp.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* 非 JSON 响应 */ }
  if (!resp.ok) {
    const name = data?.name || data?.error || '';
    throw new Error(`PayPal API ${path} HTTP ${resp.status}${name ? ` ${name}` : ''}`);
  }
  return data;
}

// ---- Supabase REST（service role，绕 RLS；无 key 时调用方降级） ----
function sbHeaders(cfg: PayPalConfig, extra?: Record<string, string>) {
  return {
    apikey: cfg.serviceRoleKey,
    Authorization: `Bearer ${cfg.serviceRoleKey}`,
    'Content-Type': 'application/json',
    ...(extra || {}),
  };
}

export interface DbOrder {
  id: string;
  status: string;
  note: string | null;
  currency: string | null;
  revenue_amount: number | null;
  total_price: number | null;
  payment_status: string | null;
  payment_ref: string | null;
  paid_amount: number | null;
  paid_currency: string | null;
  refund_amount: number | null;
}

const ORDER_COLS =
  'id,status,note,currency,revenue_amount,total_price,payment_status,payment_ref,paid_amount,paid_currency,refund_amount';

/** 按 PayPal 订单号匹配内部订单：payment_ref 精确，或 note 含「PayPal 订单号 X」 */
export async function findOrderByPayPalRef(cfg: PayPalConfig, ref: string): Promise<DbOrder | null> {
  const safe = ref.replace(/[^A-Za-z0-9-]/g, '');
  if (!safe) return null;
  const url = `${cfg.supabaseUrl}/rest/v1/orders?select=${ORDER_COLS}` +
    `&or=(payment_ref.eq.${safe},note.ilike.*${safe}*)&limit=2`;
  const resp = await fetch(url, { headers: sbHeaders(cfg) });
  if (!resp.ok) throw new Error(`Supabase 查询订单失败 HTTP ${resp.status}`);
  const rows = (await resp.json()) as DbOrder[];
  return rows[0] || null;
}

export async function updateOrder(cfg: PayPalConfig, id: string, patch: Record<string, any>): Promise<void> {
  const resp = await fetch(`${cfg.supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: sbHeaders(cfg, { Prefer: 'return=minimal' }),
    body: JSON.stringify(patch),
  });
  if (!resp.ok) throw new Error(`Supabase 更新订单失败 HTTP ${resp.status}`);
}

/**
 * 事件幂等：写入 paypal_webhook_events（migration 20261230010000）。
 * 返回 true=首次处理，false=重复事件跳过；表未建时返回 true（靠订单状态幂等兜底）。
 */
export async function claimEvent(
  cfg: PayPalConfig, eventId: string, eventType: string, resourceId: string,
): Promise<boolean> {
  if (!cfg.serviceRoleKey || !eventId) return true;
  const resp = await fetch(`${cfg.supabaseUrl}/rest/v1/paypal_webhook_events`, {
    method: 'POST',
    headers: sbHeaders(cfg, { Prefer: 'resolution=ignore-duplicates,return=representation' }),
    body: JSON.stringify({ event_id: eventId, event_type: eventType, resource_id: resourceId || null }),
  });
  if (resp.status === 404 || resp.status === 400) return true; // 表未建，降级
  if (!resp.ok) return true; // 幂等表异常不阻断处理，订单状态层再兜底
  const rows = await resp.json().catch(() => []);
  return Array.isArray(rows) && rows.length > 0;
}

/** 对账：实付 vs 订单快照（revenue_amount 优先，币种锁定）。返回异常列表 */
export function reconcile(order: DbOrder, paidAmount: number | null, paidCurrency: string | null): string[] {
  const anomalies: string[] = [];
  const expectedCurrency = order.currency || 'USD';
  if (paidCurrency && paidCurrency !== expectedCurrency) {
    anomalies.push(`币种不一致：实付 ${paidCurrency}，订单锁定 ${expectedCurrency}`);
  }
  if (order.revenue_amount != null && paidAmount != null
      && Math.abs(Number(order.revenue_amount) - paidAmount) > 0.01) {
    anomalies.push(`金额不一致：实付 ${paidAmount}，应收快照 ${order.revenue_amount}`);
  }
  if (order.status === 'cancelled') anomalies.push('已付款但订单已取消');
  return anomalies;
}

export function moneyOf(resource: any): { amount: number | null; currency: string | null } {
  const m = resource?.amount || resource?.purchase_units?.[0]?.amount
    || resource?.purchase_units?.[0]?.payments?.captures?.[0]?.amount;
  if (!m) return { amount: null, currency: null };
  return { amount: m.value != null ? Number(m.value) : null, currency: m.currency_code || null };
}

/** 从 webhook resource 提取 PayPal 订单号（capture 的 related_ids / checkout order 自身 id） */
export function paypalOrderIdOf(resource: any): string {
  return resource?.supplementary_data?.related_ids?.order_id
    || resource?.purchase_units?.[0]?.custom_id
    || resource?.id
    || '';
}

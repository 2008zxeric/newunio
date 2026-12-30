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

export interface OrderMatch {
  order: DbOrder | null;
  /** 多行命中：歧义，调用方必须拦截标异常，不得自动核销任意一单 */
  ambiguous: DbOrder[];
}

async function queryOrders(cfg: PayPalConfig, filter: string, limit: number): Promise<DbOrder[]> {
  const url = `${cfg.supabaseUrl}/rest/v1/orders?select=${ORDER_COLS}&${filter}&limit=${limit}`;
  const resp = await fetch(url, { headers: sbHeaders(cfg) });
  if (!resp.ok) throw new Error(`Supabase 查询订单失败 HTTP ${resp.status}`);
  return (await resp.json()) as DbOrder[];
}

/**
 * 按 PayPal 订单号匹配内部订单：
 * 1) payment_ref 精确匹配；2) 无精确命中时 note「PayPal 订单号 X」完整边界匹配
 *    （ilike 粗筛后代码内正则校验单号后不得再跟字母/数字/连字符，防子串误命中）。
 * 任一步多行命中 → ambiguous 返回全部命中行，绝不取第一行自动核销。
 */
export async function findOrderByPayPalRef(cfg: PayPalConfig, ref: string): Promise<OrderMatch> {
  const safe = ref.replace(/[^A-Za-z0-9-]/g, '');
  if (!safe) return { order: null, ambiguous: [] };
  const exact = await queryOrders(cfg, `payment_ref=eq.${safe}`, 5);
  if (exact.length === 1) return { order: exact[0], ambiguous: [] };
  if (exact.length > 1) return { order: null, ambiguous: exact };
  const coarse = await queryOrders(
    cfg, `note=ilike.${encodeURIComponent(`*PayPal 订单号 ${safe}*`)}`, 10,
  );
  const boundary = new RegExp(`PayPal 订单号\\s*${safe.replace(/-/g, '\\-')}(?![A-Za-z0-9-])`);
  const rows = coarse.filter((r) => boundary.test(r.note || ''));
  if (rows.length === 1) return { order: rows[0], ambiguous: [] };
  if (rows.length > 1) return { order: null, ambiguous: rows };
  return { order: null, ambiguous: [] };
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
 * 事件幂等 claim 状态机（migration 20261230010000 建表 +
 * 20261230020000 加 status/attempts/last_error/updated_at）：
 *   claim(pending) → 处理成功 completeEvent(done)；处理失败/未匹配
 *   releaseEvent 释放（回拨 updated_at 使其可立即被重投 reclaim）。
 * 绝不在处理前把事件标死：未匹配/抛错后 PayPal 重投必须能再次处理。
 * 返回：claimed=本次负责处理；duplicate=已 done 跳过；
 *       in_progress=另一请求正在处理（调用方回 503 让 PayPal 稍后重投）；
 *       unavailable=幂等表未建/异常，降级直接处理（订单状态层兜底）。
 */
export type ClaimState = 'claimed' | 'duplicate' | 'in_progress' | 'unavailable';

const CLAIM_STALE_MS = 5 * 60_000; // pending 超过 5 分钟视为处理者已崩，可 reclaim

export async function claimEvent(
  cfg: PayPalConfig, eventId: string, eventType: string, resourceId: string,
): Promise<ClaimState> {
  if (!cfg.serviceRoleKey || !eventId) return 'unavailable';
  const now = new Date().toISOString();
  let resp = await fetch(`${cfg.supabaseUrl}/rest/v1/paypal_webhook_events`, {
    method: 'POST',
    headers: sbHeaders(cfg, { Prefer: 'resolution=ignore-duplicates,return=representation' }),
    body: JSON.stringify({
      event_id: eventId, event_type: eventType, resource_id: resourceId || null,
      status: 'pending', attempts: 1, updated_at: now,
    }),
  });
  if (resp.status === 400) {
    // status 列 migration 未执行：退回旧表结构插入，release 时删行释放
    resp = await fetch(`${cfg.supabaseUrl}/rest/v1/paypal_webhook_events`, {
      method: 'POST',
      headers: sbHeaders(cfg, { Prefer: 'resolution=ignore-duplicates,return=representation' }),
      body: JSON.stringify({ event_id: eventId, event_type: eventType, resource_id: resourceId || null }),
    });
  }
  if (resp.status === 404 || resp.status === 400) return 'unavailable'; // 表未建，降级
  if (!resp.ok) return 'unavailable'; // 幂等表异常不阻断处理
  const rows = await resp.json().catch(() => []);
  if (Array.isArray(rows) && rows.length > 0) return 'claimed';

  // 已存在：查状态决定 duplicate / in_progress / reclaim
  const getResp = await fetch(
    `${cfg.supabaseUrl}/rest/v1/paypal_webhook_events?select=*&event_id=eq.${encodeURIComponent(eventId)}&limit=1`,
    { headers: sbHeaders(cfg) },
  );
  if (!getResp.ok) return 'unavailable';
  const existing = (await getResp.json().catch(() => []))[0];
  if (!existing) return 'unavailable';
  if (!existing.status || existing.status === 'done') return 'duplicate'; // 旧表结构无状态=已处理
  const updatedAt = existing.updated_at ? Date.parse(existing.updated_at) : 0;
  if (Date.now() - updatedAt < CLAIM_STALE_MS) return 'in_progress';
  // stale pending：以 updated_at 为条件原子 reclaim，防并发双抢
  const patchResp = await fetch(
    `${cfg.supabaseUrl}/rest/v1/paypal_webhook_events?event_id=eq.${encodeURIComponent(eventId)}` +
    `&status=eq.pending&updated_at=eq.${encodeURIComponent(existing.updated_at)}`,
    {
      method: 'PATCH',
      headers: sbHeaders(cfg, { Prefer: 'return=representation' }),
      body: JSON.stringify({
        attempts: Number(existing.attempts || 1) + 1, updated_at: now, last_error: null,
      }),
    },
  );
  if (!patchResp.ok) return 'unavailable';
  const patched = await patchResp.json().catch(() => []);
  return Array.isArray(patched) && patched.length > 0 ? 'claimed' : 'in_progress';
}

/** 处理成功后标记 done；旧表结构无 status 列时静默（行存在即 duplicate 语义） */
export async function completeEvent(cfg: PayPalConfig, eventId: string): Promise<void> {
  if (!cfg.serviceRoleKey || !eventId) return;
  await fetch(
    `${cfg.supabaseUrl}/rest/v1/paypal_webhook_events?event_id=eq.${encodeURIComponent(eventId)}`,
    {
      method: 'PATCH',
      headers: sbHeaders(cfg, { Prefer: 'return=minimal' }),
      body: JSON.stringify({ status: 'done', updated_at: new Date().toISOString(), last_error: null }),
    },
  ).catch(() => { /* 标记失败不影响已完成处理；重投时 stale reclaim 后状态层幂等兜底 */ });
}

/**
 * 处理失败/未匹配时释放 claim，让 PayPal 重投能再次处理：
 * 新表结构回拨 updated_at（保留 attempts/last_error 审计）；
 * 旧表结构直接删行。释放失败只记日志，stale reclaim 仍可恢复。
 */
export async function releaseEvent(cfg: PayPalConfig, eventId: string, error: string): Promise<void> {
  if (!cfg.serviceRoleKey || !eventId) return;
  const backdated = new Date(Date.now() - CLAIM_STALE_MS - 1000).toISOString();
  const resp = await fetch(
    `${cfg.supabaseUrl}/rest/v1/paypal_webhook_events?event_id=eq.${encodeURIComponent(eventId)}&status=eq.pending`,
    {
      method: 'PATCH',
      headers: sbHeaders(cfg, { Prefer: 'return=representation' }),
      body: JSON.stringify({ updated_at: backdated, last_error: error.slice(0, 500) }),
    },
  ).catch(() => null);
  const rows = resp?.ok ? await resp.json().catch(() => []) : [];
  if (Array.isArray(rows) && rows.length > 0) return;
  // 旧表结构（无 status 列 PATCH 失败/无行）：删行释放
  await fetch(
    `${cfg.supabaseUrl}/rest/v1/paypal_webhook_events?event_id=eq.${encodeURIComponent(eventId)}`,
    { method: 'DELETE', headers: sbHeaders(cfg, { Prefer: 'return=minimal' }) },
  ).catch(() => { /* stale reclaim 兜底 */ });
}

/**
 * 对账：实付 vs 订单快照（revenue_amount，币种锁定）。返回异常列表。
 * 空值不放行：事件金额/币种为空、应收快照为空都算异常，
 * 调用方据此标 pending_verify 人工核销，绝不 verified。
 */
export function reconcile(order: DbOrder, paidAmount: number | null, paidCurrency: string | null): string[] {
  const anomalies: string[] = [];
  const expectedCurrency = order.currency || 'USD';
  if (!paidCurrency) {
    anomalies.push('事件币种为空，无法对账');
  } else if (paidCurrency !== expectedCurrency) {
    anomalies.push(`币种不一致：实付 ${paidCurrency}，订单锁定 ${expectedCurrency}`);
  }
  if (paidAmount == null || Number.isNaN(paidAmount)) {
    anomalies.push('事件金额为空，无法对账');
  }
  if (order.revenue_amount == null) {
    anomalies.push('应收快照（revenue_amount）为空，无法对账');
  } else if (paidAmount != null && !Number.isNaN(paidAmount)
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

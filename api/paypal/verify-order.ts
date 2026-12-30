/**
 * 后台手动核销时服务端查 PayPal 订单 — POST /api/paypal/verify-order
 * body: { paypalOrderId }；需带 Supabase 登录 token（Authorization: Bearer …），
 * 服务端校验管理员身份后向 PayPal 查询订单/捕获状态并返回对账要点。
 * env 未填 secret 时返回 503 人话错误，不崩、结账不受影响。
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { paypalConfig, paypalApi, moneyOf } from './_shared.js';

async function isAdmin(authHeader: string): Promise<boolean> {
  const token = authHeader.replace(/^Bearer\s+/i, '');
  if (!token) return false;
  const supabaseUrl = (process.env.SUPABASE_URL || 'https://xuicjydgtoltdhkbqoju.supabase.co').replace(/\/$/, '');
  const resp = await fetch(`${supabaseUrl}/rest/v1/rpc/is_unio_admin`, {
    method: 'POST',
    headers: {
      // apikey 用公开 publishable key（随前端下发，非密钥）；身份以用户 JWT 为准
      apikey: process.env.SUPABASE_PUBLISHABLE_KEY
        || 'sb_publishable_FRMZij107zBOLw-13hnDkQ_pMGG6jWc',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: '{}',
  });
  if (!resp.ok) return false;
  return (await resp.json().catch(() => false)) === true;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: '仅支持 POST' });
  // 先鉴权再报配置状态；503 不列缺失 env 变量名（审计建议项）
  if (!(await isAdmin(String(req.headers.authorization || '')))) {
    return res.status(403).json({ error: '需要管理员登录后查询' });
  }
  const { cfg } = paypalConfig();
  if (!cfg) {
    return res.status(503).json({ error: 'PayPal 服务端核验未配置', configured: false });
  }
  const paypalOrderId = String(req.body?.paypalOrderId || '').trim();
  if (!/^[A-Za-z0-9-]{6,40}$/.test(paypalOrderId)) {
    return res.status(400).json({ error: 'PayPal 订单号格式不正确' });
  }
  try {
    const order = await paypalApi(cfg, `/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}`);
    const capture = order?.purchase_units?.[0]?.payments?.captures?.[0];
    const { amount, currency } = moneyOf(order);
    return res.status(200).json({
      ok: true,
      paypalOrderId: order.id,
      status: order.status, // COMPLETED / APPROVED / CREATED / VOIDED …
      captureStatus: capture?.status || null,
      captureId: capture?.id || null,
      amount, currency,
      payerEmail: order?.payer?.email_address || null,
    });
  } catch (e: any) {
    console.error('[paypal-verify-order]', e?.message);
    return res.status(502).json({ error: '查询 PayPal 失败，请核对订单号或稍后重试' });
  }
}

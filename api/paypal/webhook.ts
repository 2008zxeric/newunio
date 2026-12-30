/**
 * PayPal Webhook 服务端核验 — POST /api/paypal/webhook
 * PayPal 后台 Webhook URL 填 https://www.unioaroma.com/api/paypal/webhook
 * 勾选事件：PAYMENT.CAPTURE.COMPLETED / CHECKOUT.ORDER.APPROVED /
 *   PAYMENT.CAPTURE.DENIED / PAYMENT.CAPTURE.REFUNDED / CUSTOMER.DISPUTE.CREATED
 * env 未填（PAYPAL_CLIENT_SECRET / PAYPAL_WEBHOOK_ID）返回 401 验签失败
 * （configured:false），而非 503：PayPal 后台创建 Webhook 时会探测 URL，
 * 503 会导致无法 Save、拿不到 WEBHOOK_ID 形成死循环；401 可保存。
 * 未配置时绝不标记 verified、不写订单。结账不受影响。
 * 无 SUPABASE_SERVICE_ROLE_KEY 时只验签+日志，不写库（报告/后台待核销队列兜底）。
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  paypalConfig, paypalApi, findOrderByPayPalRef, updateOrder,
  claimEvent, reconcile, moneyOf, paypalOrderIdOf, type DbOrder,
} from './_shared.js';

async function verifySignature(cfg: any, req: VercelRequest, event: any): Promise<boolean> {
  const h = req.headers;
  const data = await paypalApi(cfg, '/v1/notifications/verify-webhook-signature', {
    method: 'POST',
    body: JSON.stringify({
      auth_algo: h['paypal-auth-algo'],
      cert_url: h['paypal-cert-url'],
      transmission_id: h['paypal-transmission-id'],
      transmission_sig: h['paypal-transmission-sig'],
      transmission_time: h['paypal-transmission-time'],
      webhook_id: cfg.webhookId,
      webhook_event: event,
    }),
  });
  return data?.verification_status === 'SUCCESS';
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: '仅支持 POST' });
  const { cfg, missing } = paypalConfig();
  if (!cfg) {
    // 未配置（含缺 PAYPAL_WEBHOOK_ID）一律 401 验签失败，不写库、不标记
    // verified；避免 503 让 PayPal 后台无法保存 Webhook 的死循环。
    console.warn('[paypal-webhook] 未配置，拒绝事件（401）缺', missing.join('、'));
    return res.status(401).json({
      error: `验签失败：PayPal 服务端核验未配置（缺 ${missing.join('、')}），事件未处理`,
      configured: false,
      missing,
    });
  }
  const event = typeof req.body === 'string' ? safeParse(req.body) : req.body;
  if (!event?.event_type) return res.status(400).json({ error: '事件体无效' });

  let verified = false;
  try {
    verified = await verifySignature(cfg, req, event);
  } catch (e: any) {
    console.error('[paypal-webhook] 验签请求失败', e?.message);
    return res.status(502).json({ error: '验签服务暂不可用，PayPal 将自动重试' });
  }
  if (!verified) {
    console.warn('[paypal-webhook] 验签失败，拒绝', event.event_type, event.id);
    return res.status(401).json({ error: '验签失败' });
  }

  const resource = event.resource || {};
  const paypalOrderId = paypalOrderIdOf(resource);
  const { amount, currency } = moneyOf(resource);
  console.log('[paypal-webhook]', event.event_type, 'event', event.id, 'paypalOrder', paypalOrderId);

  if (!cfg.serviceRoleKey) {
    console.warn('[paypal-webhook] 未配置 SUPABASE_SERVICE_ROLE_KEY，仅验签+日志，未写库');
    return res.status(200).json({ ok: true, written: false, reason: 'no_service_role_key' });
  }

  try {
    const first = await claimEvent(cfg, event.id || '', event.event_type, resource.id || '');
    if (!first) return res.status(200).json({ ok: true, duplicate: true });

    const order = paypalOrderId ? await findOrderByPayPalRef(cfg, paypalOrderId) : null;
    if (!order) {
      console.warn('[paypal-webhook] 未匹配内部订单', paypalOrderId);
      return res.status(200).json({ ok: true, matched: false });
    }
    await applyEvent(cfg, event.event_type, order, { paypalOrderId, amount, currency, resource });
    return res.status(200).json({ ok: true, matched: true, orderId: order.id });
  } catch (e: any) {
    console.error('[paypal-webhook] 处理失败', e?.message);
    return res.status(500).json({ error: '处理失败，PayPal 将自动重试' });
  }
}

function safeParse(s: string) { try { return JSON.parse(s); } catch { return null; } }

async function applyEvent(
  cfg: any, type: string, order: DbOrder,
  ctx: { paypalOrderId: string; amount: number | null; currency: string | null; resource: any },
) {
  const now = new Date().toISOString();
  const base: Record<string, any> = {
    payment_channel: 'paypal',
    payment_ref: ctx.paypalOrderId,
    verified_by: 'paypal-webhook',
  };
  switch (type) {
    case 'PAYMENT.CAPTURE.COMPLETED':
    case 'CHECKOUT.ORDER.APPROVED': {
      const anomalies = reconcile(order, ctx.amount, ctx.currency);
      const patch: Record<string, any> = {
        ...base,
        paid_amount: ctx.amount,
        paid_currency: ctx.currency,
        verified_at: now,
        payment_status: anomalies.length ? 'pending_verify' : 'verified',
      };
      // 对账无异常且订单待处理 → 推进履约到已付款（与手动核销同口径）
      if (!anomalies.length && order.status === 'pending') patch.status = 'paid';
      if (anomalies.length) {
        patch.note = `${order.note || ''} · webhook对账异常：${anomalies.join('；')}`.trim();
        console.warn('[paypal-webhook] 对账异常', order.id, anomalies);
      }
      await updateOrder(cfg, order.id, patch);
      break;
    }
    case 'PAYMENT.CAPTURE.DENIED':
      await updateOrder(cfg, order.id, { ...base, payment_status: 'failed' });
      break;
    case 'PAYMENT.CAPTURE.REFUNDED': {
      const refund = ctx.amount ?? 0;
      const expected = order.revenue_amount != null ? Number(order.revenue_amount) : null;
      await updateOrder(cfg, order.id, {
        ...base,
        refund_amount: refund,
        payment_status: expected != null && refund >= expected - 0.01 ? 'refunded' : 'partial',
      });
      break;
    }
    case 'CUSTOMER.DISPUTE.CREATED':
      await updateOrder(cfg, order.id, {
        ...base, payment_status: 'disputed', dispute_status: 'open',
      });
      break;
    default:
      console.log('[paypal-webhook] 未处理事件类型，忽略', type);
  }
}

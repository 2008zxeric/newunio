/**
 * PayPal Webhook 服务端核验 — POST /api/paypal/webhook
 * PayPal 后台 Webhook URL 填 https://www.unioaroma.com/api/paypal/webhook
 * 勾选事件：PAYMENT.CAPTURE.COMPLETED / CHECKOUT.ORDER.APPROVED /
 *   PAYMENT.CAPTURE.DENIED / PAYMENT.CAPTURE.REFUNDED / CUSTOMER.DISPUTE.CREATED
 * env 未填返回 401 验签失败（不列 env 名），结账不受影响。
 * 无 SUPABASE_SERVICE_ROLE_KEY 时只验签+日志，不写库（报告/后台待核销队列兜底）。
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  paypalConfig, paypalApi, findOrderByPayPalRef, updateOrder,
  claimEvent, completeEvent, releaseEvent, reconcile, moneyOf, paypalOrderIdOf, type DbOrder,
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
  const { cfg } = paypalConfig();
  if (!cfg) {
    // 未配置一律 401 验签失败（PR#29：503 会让 PayPal 后台无法保存 Webhook）；
    // 响应不列缺失 env 变量名（审计建议项），不写库、不标记 verified。
    console.warn('[paypal-webhook] 未配置，拒绝事件（401）');
    return res.status(401).json({ error: '验签失败：PayPal 服务端核验未配置，事件未处理', configured: false });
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

  const eventId = event.id || '';
  const claim = await claimEvent(cfg, eventId, event.event_type, resource.id || '');
  if (claim === 'duplicate') return res.status(200).json({ ok: true, duplicate: true });
  if (claim === 'in_progress') {
    return res.status(503).json({ error: '事件处理中，PayPal 将自动重试' });
  }
  try {
    const match = paypalOrderId
      ? await findOrderByPayPalRef(cfg, paypalOrderId)
      : { order: null, ambiguous: [] as DbOrder[] };
    if (match.ambiguous.length > 1) {
      // 多行命中：全部标异常进待核销，绝不自动核销任意一单；事件视为已处理
      console.warn('[paypal-webhook] 订单匹配歧义', paypalOrderId,
        match.ambiguous.map((o) => o.id).join(','));
      for (const o of match.ambiguous) await markAmbiguous(cfg, o, paypalOrderId);
      await completeEvent(cfg, eventId);
      return res.status(200).json({ ok: true, matched: false, ambiguous: true });
    }
    if (!match.order) {
      // 未匹配：释放 claim + 503 触发 PayPal 重投（订单可能尚未落库），不吞事件
      console.warn('[paypal-webhook] 未匹配内部订单，释放 claim 待重投', paypalOrderId);
      await releaseEvent(cfg, eventId, 'unmatched_order');
      return res.status(503).json({ ok: false, matched: false, error: '未匹配内部订单，PayPal 将自动重试' });
    }
    await applyEvent(cfg, event.event_type, match.order, { paypalOrderId, amount, currency, resource });
    await completeEvent(cfg, eventId);
    return res.status(200).json({ ok: true, matched: true, orderId: match.order.id });
  } catch (e: any) {
    console.error('[paypal-webhook] 处理失败，释放 claim 待重投', e?.message);
    await releaseEvent(cfg, eventId, e?.message || 'apply_failed');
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
    case 'CHECKOUT.ORDER.APPROVED': {
      // APPROVED 只是买家批准、尚未 capture：只记录待捕获，
      // 绝不 verified、绝不推进 paid（capture 仍可能失败/过期）。
      // 已 verified/争议/退款的订单不被迟到的 APPROVED 降级。
      if (['verified', 'disputed', 'refunded', 'partial'].includes(order.payment_status || '')) break;
      const marker = 'webhook：买家已批准待 capture';
      const patch: Record<string, any> = { ...base, payment_status: 'pending_verify' };
      if (!(order.note || '').includes(marker)) {
        patch.note = `${order.note || ''} · ${marker}`.trim();
      }
      await updateOrder(cfg, order.id, patch);
      break;
    }
    case 'PAYMENT.CAPTURE.COMPLETED': {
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
      if (order.payment_status !== 'verified') {
        await updateOrder(cfg, order.id, { ...base, payment_status: 'failed' });
      }
      break;
    case 'PAYMENT.CAPTURE.REFUNDED': {
      // 多次部分退款累加（事件幂等 claim 防同一事件重复累加）
      const cumulative = Number(order.refund_amount || 0) + (ctx.amount ?? 0);
      const expected = order.revenue_amount != null ? Number(order.revenue_amount) : null;
      await updateOrder(cfg, order.id, {
        ...base,
        refund_amount: Math.round(cumulative * 100) / 100,
        payment_status: expected != null && cumulative >= expected - 0.01 ? 'refunded' : 'partial',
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

/** 匹配歧义：标 pending_verify + note 异常（去重），人工核销分辨 */
async function markAmbiguous(cfg: any, order: DbOrder, paypalOrderId: string) {
  const marker = `webhook匹配歧义：PayPal 单号 ${paypalOrderId} 命中多单，未自动核销`;
  const patch: Record<string, any> = { payment_status: 'pending_verify' };
  if (!(order.note || '').includes(marker)) {
    patch.note = `${order.note || ''} · ${marker}`.trim();
  }
  if (order.payment_status !== 'verified') await updateOrder(cfg, order.id, patch);
}

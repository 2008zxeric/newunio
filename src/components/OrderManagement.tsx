import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { motion, AnimatePresence } from 'motion/react';
import {
  Package, Truck, CheckCircle2, XCircle, ClipboardList, Search, Download,
  BellRing, Mail, X, ChevronRight, Clock, ListChecks, ClipboardPaste,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useSearchParams } from 'react-router-dom';
import { Order, OrderStatus } from '../types';
import { applyStockDecrement } from '../data/stockConfig';
import { assignBatchTrace } from '../lib/batches';
import { useConfirm } from '../admin/components/ConfirmDialog';
import { useToast } from '../admin/components/Toast';
import { useAuth, writeAuditLog } from '../lib/auth';
import { computeOrderProfit, DEFAULT_PROFIT_CONFIG, ProfitConfig, OrderProfit } from '../lib/orderProfit';
import {
  PAYMENT_STATUS_META, PAYMENT_CHANNELS, reconcileOrder, duplicatePaymentRefs,
  needsPaymentVerify, buildDisputeEvidencePack, downloadTextFile, ReconcileResult,
} from '../lib/paymentCompliance';

/**
 * 订单管理（后台 UX-4）：状态筛选/搜索 + 待发货队列 + 批量粘贴运单号 +
 * 发货确认流（承运商/单号校验/邮件模板站内弹窗）+ 只读时间轴防误触。
 * 数据源：Supabase orders（管理员 RLS）+ 本机 localStorage 补充。
 * 结构化字段（carrier/buyer_email/currency/shipping_address/recipient_name/shipped_at）
 * 待 migration 20261229010000 执行后生效；未执行时自动降级：
 * 地址/邮箱/PayPal 金额从 note 解析展示，承运商只随邮件发送不落库。
 */

const STATUS_META: Record<OrderStatus, { label: string; color: string; dot: string }> = {
  pending: { label: '待处理', color: 'bg-warn/10 text-warn border-warn/30', dot: 'bg-warn' },
  paid: { label: '已核销', color: 'bg-info/10 text-info border-info/30', dot: 'bg-info' },
  prepared: { label: '待配货', color: 'bg-info/10 text-info border-info/30', dot: 'bg-info' },
  shipped: { label: '已发货', color: 'bg-ink/5 text-ink border-ink/20', dot: 'bg-ink' },
  delivered: { label: '已收货', color: 'bg-ok/10 text-ok border-ok/30', dot: 'bg-ok' },
  cancelled: { label: '已取消', color: 'bg-black/5 text-muted border-line', dot: 'bg-muted' },
};

const FLOW: OrderStatus[] = ['pending', 'paid', 'prepared', 'shipped', 'delivered'];
const ALLOWED: Partial<Record<OrderStatus, OrderStatus[]>> = {
  pending: ['paid', 'cancelled'], paid: ['prepared', 'cancelled'],
  prepared: ['shipped', 'cancelled'], shipped: ['delivered'], delivered: [], cancelled: [],
};
const CARRIERS = ['云途物流', '燕文物流', '顺丰国际', 'DHL', 'FedEx', 'UPS', 'EMS', '其他'];

/** 从 note 解析结构化信息（订单结构化字段落地前的过渡解析） */
export function parseOrderNote(o: Order) {
  const note = o.note || '';
  const usd = note.match(/PayPal 已付款 \$([0-9]+(?:\.[0-9]+)?) USD/);
  const paypalId = note.match(/PayPal 订单号\s*([A-Za-z0-9-]+)/);
  const addr = note.match(/收货[:：]\s*([^·]+)/);
  const email = (o.wechatId.match(/[^\s@]+@[^\s@]+\.[^\s@]+/) || note.match(/[^\s@·]+@[^\s@·]+\.[^\s@·]+/) || [null])[0];
  return {
    amountUsd: usd ? Number(usd[1]) : null,
    paypalId: paypalId ? paypalId[1] : null,
    address: addr ? addr[1].trim() : null,
    email,
    recipient: null as string | null,
  };
}

const waitHours = (o: Order) => Math.max(0, (Date.now() - new Date(o.createdAt).getTime()) / 3.6e6);
const isStuck = (o: Order) => ['pending', 'paid', 'prepared'].includes(o.status) && waitHours(o) > 24;
const trackingValid = (t: string) => /^[A-Za-z0-9-]{6,40}$/.test(t.trim());

type ShipDraft = { order: Order; carrier: string; tracking: string; email: string; sendMail: boolean; template: string };

export function OrderManagement() {
  const confirmDialog = useConfirm();
  const toast = useToast();
  const { user } = useAuth();
  const { orders: localOrders, updateOrderStatus } = useCart();
  const [dbOrders, setDbOrders] = useState<Order[] | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [carrierSupported, setCarrierSupported] = useState<boolean | null>(null);
  const [paymentSupported, setPaymentSupported] = useState<boolean | null>(null);
  const [verifyDraft, setVerifyDraft] = useState<Order | null>(null);

  const loadDb = async () => {
    const { data, error } = await supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(500);
    if (error) { setDbError('数据库订单读取失败，当前显示本机订单，请检查网络后刷新'); console.error(error); return; }
    setDbError(null);
    const rows = data || [];
    if (rows.length) { setCarrierSupported('carrier' in rows[0]); setPaymentSupported('payment_status' in rows[0]); }
    setDbOrders(rows.map((r: any) => ({
      id: r.id, items: Array.isArray(r.items) ? r.items : [], totalPrice: Number(r.total_price || 0),
      wechatId: r.wechat_id || '', status: (r.status || 'pending') as OrderStatus,
      trackingNumber: r.tracking_number || undefined, note: r.note || undefined,
      createdAt: r.created_at || new Date().toISOString(),
      carrier: r.carrier || undefined, buyerEmail: r.buyer_email || undefined,
      currency: r.currency || undefined, shippingAddress: r.shipping_address || undefined,
      recipientName: r.recipient_name || undefined,
      channel: r.channel || undefined,
      couponCode: r.coupon_code || undefined,
      couponDiscount: Number(r.coupon_discount || 0),
      shippingFee: r.shipping_fee != null ? Number(r.shipping_fee) : undefined,
      revenueAmount: r.revenue_amount != null ? Number(r.revenue_amount) : undefined,
      refundAmount: Number(r.refund_amount || 0),
      paymentStatus: r.payment_status || undefined,
      paymentChannel: r.payment_channel || undefined,
      paymentRef: r.payment_ref || undefined,
      paidAmount: r.paid_amount != null ? Number(r.paid_amount) : undefined,
      paidCurrency: r.paid_currency || undefined,
      verifiedAt: r.verified_at || undefined,
      verifiedBy: r.verified_by || undefined,
      disputeStatus: r.dispute_status || undefined,
      taxAmount: r.tax_amount != null ? Number(r.tax_amount) : undefined,
      taxRate: r.tax_rate != null ? Number(r.tax_rate) : undefined,
      destCountry: r.dest_country || undefined,
    } as Order)));
  };
  useEffect(() => { loadDb(); }, []);

  // 单单利润数据：商品成本（管理员 RPC）+ 佣金台账 + 估算配置，失败静默降级为估算口径
  const [costByCode, setCostByCode] = useState<Map<string, number>>(new Map());
  const [commissionByOrder, setCommissionByOrder] = useState<Map<string, { amount: number; currency: string }>>(new Map());
  const [profitCfg, setProfitCfg] = useState<ProfitConfig>(DEFAULT_PROFIT_CONFIG);
  useEffect(() => {
    (async () => {
      try {
        const [prod, costs, comm, pcfg] = await Promise.all([
          supabase.from('products').select('id,code').limit(1000),
          supabase.rpc('admin_product_costs'),
          supabase.from('commissions').select('order_id,amount,currency,status').limit(1000),
          supabase.from('order_profit_config').select('*').eq('id', 1).maybeSingle(),
        ]);
        const codeById = new Map(((prod.data || []) as any[]).map((x) => [x.id, x.code]));
        const cm = new Map<string, number>();
        if (Array.isArray(costs.data)) (costs.data as any[]).forEach((x) => {
          const code = codeById.get(x.id);
          if (code && Number(x.cost_per_liter) > 0) cm.set(code, Number(x.cost_per_liter));
        });
        setCostByCode(cm);
        const km = new Map<string, { amount: number; currency: string }>();
        ((comm.data || []) as any[]).forEach((x) => {
          if (x.status !== 'void') km.set(x.order_id, { amount: Number(x.amount || 0), currency: x.currency || 'CNY' });
        });
        setCommissionByOrder(km);
        if (pcfg.data) {
          const d = pcfg.data as any;
          setProfitCfg({
            paypalFeeRate: Number(d.paypal_fee_rate), paypalFeeFixedUsd: Number(d.paypal_fee_fixed_usd),
            fxUsdCny: Number(d.fx_usd_cny), shipCostUsd: Number(d.ship_cost_usd), shipCostCny: Number(d.ship_cost_cny),
          });
        }
      } catch { /* 利润卡按默认估算口径展示 */ }
    })();
  }, []);
  const profitOf = (o: Order): OrderProfit => computeOrderProfit(o, {
    costPerLiterByCode: costByCode,
    commission: commissionByOrder.get(o.id) || null, config: profitCfg,
  });
  const saveRefund = async (o: Order, amount: number) => {
    const { error } = await supabase.from('orders').update({ refund_amount: amount }).eq('id', o.id);
    if (error) { toast.error(`退款登记失败（migration 20261229040000 未执行？）：${error.message}`); return; }
    setDbOrders((prev) => prev?.map((x) => (x.id === o.id ? { ...x, refundAmount: amount } : x)) ?? prev);
    toast.success(`订单 ${o.id} 退款已登记`);
  };

  const orders = useMemo(() => {
    if (!dbOrders) return localOrders;
    const ids = new Set(dbOrders.map((o) => o.id));
    return [...dbOrders, ...localOrders.filter((o) => !ids.has(o.id))];
  }, [dbOrders, localOrders]);

  const dupRefs = useMemo(() => duplicatePaymentRefs(dbOrders || []), [dbOrders]);
  const verifyQueue = useMemo(
    () => orders.filter((o) => needsPaymentVerify(o, dupRefs))
      .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt)),
    [orders, dupRefs],
  );

  /** 手动核销强化：对账异常强制确认；结构化字段落库，未 migration 时 note 留痕降级 */
  const manualVerify = async (o: Order, form: { channel: string; ref: string; amount: string; currency: string }) => {
    const r = reconcileOrder(o, dupRefs);
    if (r.anomalies.length && !(await confirmDialog({
      title: `订单 ${o.id} 对账异常，仍核销？`,
      description: r.anomalies.join('；') + '。请先到 PayPal/收款账户核对实收，确认无误再核销。',
      confirmLabel: '已核对，确认核销', tone: 'danger',
    }))) return false;
    const amount = form.amount ? Number(form.amount) : r.paid.amount;
    const stamp = new Date().toLocaleString('zh-CN');
    const payload: Record<string, any> = { status: 'paid' };
    if (paymentSupported) {
      payload.payment_status = 'verified';
      payload.payment_channel = form.channel || r.paid.channel;
      payload.payment_ref = form.ref || r.paid.ref;
      payload.paid_amount = amount;
      payload.paid_currency = form.currency || r.paid.currency || r.expected.currency;
      payload.verified_at = new Date().toISOString();
      payload.verified_by = user?.username || 'admin';
    } else {
      payload.note = `${o.note || ''} · 已手动核销 ${stamp}${form.ref ? ` 单号${form.ref}` : ''}`.trim();
    }
    let { error } = await supabase.from('orders').update(payload).eq('id', o.id);
    if (error && paymentSupported) {
      setPaymentSupported(false);
      ({ error } = await supabase.from('orders').update({
        status: 'paid',
        note: `${o.note || ''} · 已手动核销 ${stamp}${form.ref ? ` 单号${form.ref}` : ''}`.trim(),
      }).eq('id', o.id));
    }
    if (error) { toast.error(`核销保存失败：${error.message}`); return false; }
    if (user) writeAuditLog(user.id, 'order_payment_verify', 'order', o.id, {
      channel: form.channel, ref: form.ref || r.paid.ref, amount,
      currency: form.currency, anomalies: r.anomalies,
    });
    toast.success(`订单 ${o.id} 已核销${r.anomalies.length ? '（含异常确认，已审计留痕）' : ''}`);
    await loadDb();
    if (o.note?.startsWith('到货提醒')) return true;
    applyStockDecrement(o.id, o.items.map((i) => ({ code: i.code, qty: i.qty }))).catch(() => {});
    return true;
  };

  const saveTax = async (o: Order, tax: { taxAmount: string; taxRate: string; destCountry: string }) => {
    if (!paymentSupported) { toast.error('税务字段待 migration 20261229050000 执行后可登记'); return; }
    const { error } = await supabase.from('orders').update({
      tax_amount: tax.taxAmount ? Number(tax.taxAmount) : null,
      tax_rate: tax.taxRate ? Number(tax.taxRate) : null,
      dest_country: tax.destCountry.trim() || null,
    }).eq('id', o.id);
    if (error) { toast.error(`税务登记失败：${error.message}`); return; }
    toast.success(`订单 ${o.id} 税务记录已保存（仅记录，不作申报计算）`);
    loadDb();
  };

  const markDisputed = async (o: Order) => {
    if (!(await confirmDialog({
      title: `标记订单 ${o.id} 为争议中？`,
      description: '支付状态置为争议中并审计留痕；请同步导出争议证据包到 PayPal 举证。',
      confirmLabel: '标记争议',
    }))) return;
    if (paymentSupported) {
      const { error } = await supabase.from('orders')
        .update({ payment_status: 'disputed', dispute_status: 'open' }).eq('id', o.id);
      if (error) { toast.error(`标记失败：${error.message}`); return; }
    } else {
      const { error } = await supabase.from('orders')
        .update({ note: `${o.note || ''} · 争议中 ${new Date().toLocaleString('zh-CN')}`.trim() }).eq('id', o.id);
      if (error) { toast.error(`标记失败：${error.message}`); return; }
    }
    if (user) writeAuditLog(user.id, 'order_dispute_mark', 'order', o.id, {});
    toast.success(`订单 ${o.id} 已标记争议中`);
    loadDb();
  };

  const exportEvidence = async (o: Order) => {
    let audit: any[] = [];
    try {
      const { data } = await supabase.from('audit_logs').select('action,created_at,detail')
        .eq('target_id', o.id).order('created_at', { ascending: true }).limit(100);
      audit = (data || []).map((x: any) => ({ action: x.action, created_at: x.created_at, details: x.detail }));
    } catch { /* 审计不可读时证据包明示缺口 */ }
    let batchTrace: string[] = [];
    try {
      const { data } = await supabase.from('orders').select('batch_trace').eq('id', o.id).maybeSingle();
      const trace = (data as any)?.batch_trace;
      if (Array.isArray(trace)) batchTrace = trace.map((x: any) => `${x.code}·${x.batch_no}`);
    } catch { /* 无批次表静默 */ }
    downloadTextFile(
      `UNIO_争议证据包_${o.id}_${new Date().toISOString().slice(0, 10)}.md`,
      buildDisputeEvidencePack(o, { audit, batchTrace, generatedBy: user?.username }),
    );
    if (user) writeAuditLog(user.id, 'order_evidence_export', 'order', o.id, {});
    toast.success(`订单 ${o.id} 争议证据包已下载`);
  };


  const [searchParams] = useSearchParams();
  const statusParam = searchParams.get('status') as OrderStatus | null;
  const [filter, setFilter] = useState<'all' | OrderStatus>(
    statusParam && statusParam in STATUS_META ? statusParam : 'all'
  );
  useEffect(() => {
    if (statusParam && statusParam in STATUS_META) setFilter(statusParam);
  }, [statusParam]);
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  useEffect(() => { const q = searchParams.get('q'); if (q) setSearch(q); }, [searchParams]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [queueMode, setQueueMode] = useState(false);
  const [queueIdx, setQueueIdx] = useState(0);
  const [batchOpen, setBatchOpen] = useState(false);
  const [shipDraft, setShipDraft] = useState<ShipDraft | null>(null);
  const [mailDraft, setMailDraft] = useState<ShipDraft | null>(null);
  const [busy, setBusy] = useState(false);

  const shipQueue = useMemo(
    () => orders.filter((o) => o.status === 'paid' || o.status === 'prepared')
      .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt)),
    [orders]
  );

  const filtered = orders.filter((o) => {
    if (filter !== 'all' && o.status !== filter) return false;
    if (search) {
      const q = search.toLowerCase();
      const p = parseOrderNote(o);
      const hay = [o.id, o.wechatId, o.trackingNumber || '', p.email || '', p.address || '',
        (o as any).buyerEmail || '', (o as any).shippingAddress || '', (o as any).recipientName || '',
        ...o.items.flatMap((i) => [i.cn, i.en || '', i.code])].join(' ').toLowerCase();
      return hay.includes(q);
    }
    return true;
  });
  const countBy = (s: OrderStatus) => orders.filter((o) => o.status === s).length;

  const exportCSV = () => {
    const rows = filtered.map((o) => {
      const p = parseOrderNote(o);
      return {
        订单号: o.id, 下单时间: new Date(o.createdAt).toLocaleString('zh-CN'),
        联系方式: o.wechatId, 邮箱: (o as any).buyerEmail || p.email || '',
        收货地址: (o as any).shippingAddress || p.address || '',
        商品: o.items.map((i) => `${i.cn || i.en} x${i.qty}`).join('；'),
        金额CNY: o.totalPrice, 金额USD: p.amountUsd ?? '',
        状态: STATUS_META[o.status]?.label || o.status,
        承运商: (o as any).carrier || '', 物流单号: o.trackingNumber || '',
      };
    });
    if (!rows.length) return;
    const header = Object.keys(rows[0]) as (keyof typeof rows[0])[];
    const csv = [header.join(','), ...rows.map((r) => header.map((h) => `"${String(r[h]).replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `UNIO_订单报表_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  /** 状态变更：直写 Supabase + 乐观更新 + 审计；成功后扣库存（幂等）。返回是否成功 */
  const handleUpdate = async (
    orderId: string, status: OrderStatus,
    opts?: { trackingNumber?: string; carrier?: string; silent?: boolean }
  ): Promise<boolean> => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return false;
    if (order.status !== status && !(ALLOWED[order.status] || []).includes(status)) {
      toast.error(`订单 ${orderId} 不能从「${STATUS_META[order.status]?.label}」直接变为「${STATUS_META[status]?.label}」，请按顺序流转`);
      return false;
    }
    if (status === 'cancelled' && !(await confirmDialog({
      title: `取消订单 ${orderId}？`, description: '取消后不可恢复，订单将终止履约。',
      confirmLabel: '取消订单', tone: 'danger',
    }))) return false;
    const prevDb = dbOrders;
    setDbOrders((prev) => prev?.map((o) => (o.id === orderId
      ? { ...o, status, trackingNumber: opts?.trackingNumber ?? o.trackingNumber, carrier: opts?.carrier ?? (o as any).carrier } as Order : o)) ?? prev);
    updateOrderStatus(orderId, status, opts?.trackingNumber);
    const payload: Record<string, any> = { status };
    if (opts?.trackingNumber) payload.tracking_number = opts.trackingNumber;
    if (opts?.carrier && carrierSupported) { payload.carrier = opts.carrier; payload.shipped_at = new Date().toISOString(); }
    let { error } = await supabase.from('orders').update(payload).eq('id', orderId);
    if (error && payload.carrier) {
      // migration 未执行时降级：去掉新字段重试，状态/单号照常落库
      setCarrierSupported(false);
      delete payload.carrier; delete payload.shipped_at;
      ({ error } = await supabase.from('orders').update(payload).eq('id', orderId));
    }
    if (error) {
      setDbOrders(prevDb);
      console.error(error);
      toast.error(`订单 ${orderId} 状态保存失败，界面已回滚，请检查网络或权限后重试`);
      return false;
    }
    if (user) writeAuditLog(user.id, status === 'shipped' ? 'order_ship' : 'order_status', 'order', orderId, {
      from: order.status, to: status, tracking: opts?.trackingNumber || null, carrier: opts?.carrier || null,
    });
    if (!opts?.silent) toast.success(`订单 ${orderId} 已${STATUS_META[status].label}`);
    if (status === 'shipped') {
      // 批次追溯：按 FEFO 记录实际发出批次（无批次数据静默跳过，不阻断发货）
      assignBatchTrace(order.id, order.items.map((i) => ({ code: i.code, qty: i.qty })))
        .then((t) => { if (t.length && !opts?.silent) toast.info(`已记录发货批次：${t.map((x) => `${x.code}·${x.batch_no}`).join('、')}`); })
        .catch(() => {});
    }
    if (order.note?.startsWith('到货提醒')) return true;
    if (!['paid', 'prepared', 'shipped'].includes(status)) return true;
    applyStockDecrement(order.id, order.items.map((i) => ({ code: i.code, qty: i.qty })))
      .then((r) => { if (r.applied && !opts?.silent) toast.info(`订单 ${order.id} 已自动扣减库存`); })
      .catch((e) => { console.error(e); toast.error(`订单 ${order.id} 扣库存失败，请到「库存开关」手动核对`); });
    return true;
  };

  const sendShippedMail = async (d: ShipDraft): Promise<boolean> => {
    try {
      const r = await fetch('/api/order-email', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'shipped', orderId: d.order.id,
          items: d.order.items.map((i) => ({ cn: i.cn, en: i.en, code: i.code, price: i.price, qty: i.qty })),
          buyerEmail: d.email.trim(), trackingNumber: d.tracking.trim() || undefined,
          carrier: d.carrier, template: d.template,
        }),
      });
      const body = await r.json().catch(() => ({}));
      if (r.ok && body.ok) { toast.success(`发货邮件已发送至 ${d.email.trim()}`); return true; }
      toast.error(`发货邮件发送失败${body.error ? `（${body.error}）` : ''}，订单状态不受影响，可稍后重发`);
      return false;
    } catch (e) {
      console.error(e);
      toast.error('发货邮件发送失败（网络异常），订单状态不受影响，可稍后重发');
      return false;
    }
  };

  const openShip = (order: Order) => {
    const p = parseOrderNote(order);
    setShipDraft({
      order, carrier: (order as any).carrier || CARRIERS[0], tracking: order.trackingNumber || '',
      email: (order as any).buyerEmail || p.email || '', sendMail: true,
      template: `您好，您的 UNIO AROMA 订单 ${order.id} 已发货。\n承运商：{carrier}\n物流单号：{tracking}\n中国仓直发，预计 7–12 天送达。如有疑问请回复本邮件。\n\nHello, your UNIO AROMA order ${order.id} has shipped via {carrier}, tracking {tracking}. Estimated delivery 7–12 days.`,
    });
  };

  const confirmShip = async () => {
    if (!shipDraft) return;
    const d = shipDraft;
    if (!trackingValid(d.tracking)) { toast.error('物流单号格式不正确：需 6–40 位字母/数字/连字符'); return; }
    if (d.sendMail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) { toast.error('买家邮箱格式不正确，或取消勾选发送邮件'); return; }
    setBusy(true);
    let ok = true;
    if (d.order.status === 'paid') ok = await handleUpdate(d.order.id, 'prepared', { silent: true });
    if (ok) ok = await handleUpdate(d.order.id, 'shipped', { trackingNumber: d.tracking.trim(), carrier: d.carrier });
    setBusy(false);
    if (!ok) return;
    setShipDraft(null);
    if (d.sendMail) await sendShippedMail({ ...d, template: d.template.replaceAll('{carrier}', d.carrier).replaceAll('{tracking}', d.tracking.trim()) });
    if (queueMode) setQueueIdx((i) => i + 1);
  };

  const waitlistOrders = orders.filter((o) => o.note?.startsWith('到货提醒') && o.status === 'pending');
  const soldOrders = orders.filter((o) => o.note?.includes('PayPal 已付款') && ['pending', 'paid', 'prepared'].includes(o.status));
  const restockItems = new Map<string, { cn: string; code: string; qty: number; contacts: string[] }>();
  waitlistOrders.forEach((o) => o.items.forEach((i) => {
    const cur = restockItems.get(i.code) || { cn: i.cn, code: i.code, qty: 0, contacts: [] };
    cur.qty += i.qty; cur.contacts.push(o.wechatId); restockItems.set(i.code, cur);
  }));

  const queueOrder = queueMode ? shipQueue[Math.min(queueIdx, Math.max(0, shipQueue.length - 1))] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>{dbOrders ? `已同步数据库订单 ${dbOrders.length} 单（最近 500 单）` : dbError || '正在同步数据库订单…'}</span>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <button onClick={() => { setQueueMode(true); setQueueIdx(0); }} disabled={!shipQueue.length}
            className="flex-1 sm:flex-none justify-center whitespace-nowrap px-3 py-2 sm:py-1.5 rounded-control bg-ink text-paper font-semibold disabled:opacity-40 inline-flex items-center gap-1.5">
            <ListChecks size={14} /> 待发货队列（{shipQueue.length}）
          </button>
          <button onClick={() => setBatchOpen(true)}
            className="flex-1 sm:flex-none justify-center whitespace-nowrap px-3 py-2 sm:py-1.5 rounded-control border border-line bg-paper font-semibold inline-flex items-center gap-1.5">
            <ClipboardPaste size={14} /> 批量粘贴运单号
          </button>
          <button onClick={loadDb} className="shrink-0 whitespace-nowrap px-3 py-2 sm:py-1.5 rounded-control border border-line bg-paper font-semibold">刷新</button>
        </div>
      </div>

      {(waitlistOrders.length > 0 || soldOrders.length > 0) && (
        <div className="rounded-card border border-warn/40 bg-warn/5 p-4 space-y-2">
          <p className="font-bold text-warn flex items-center gap-2 text-sm"><BellRing className="w-4 h-4" /> 补货提醒</p>
          {[...restockItems.values()].map((r) => (
            <p key={r.code} className="text-xs leading-relaxed">
              <span className="font-semibold">{r.cn}（{r.code}）</span> 有 {r.qty} 件到货提醒等待补货
              <span className="text-muted"> · 联系方式：{r.contacts.join('、')}</span>
            </p>
          ))}
          {soldOrders.length > 0 && (
            <p className="text-xs leading-relaxed">
              已付款售出待处理 {soldOrders.length} 单：
              {soldOrders.map((o) => o.items.map((i) => `${i.cn}×${i.qty}`).join('、')).join('；')}
              ——核销后系统自动扣库存（每单只扣一次）；发货后记得补货。
            </p>
          )}
        </div>
      )}

      {verifyQueue.length > 0 && (
        <div className="rounded-card border border-bad/40 bg-bad/[0.03] p-4 space-y-2">
          <p className="font-bold text-bad flex items-center gap-2 text-sm">
            <BellRing className="w-4 h-4" /> 待核销队列（{verifyQueue.length} 单）
            <span className="text-[11px] font-normal text-muted">金额/币种对账异常标红，核销前先到收款账户核对实收</span>
          </p>
          {verifyQueue.slice(0, 10).map((o) => {
            const r = reconcileOrder(o, dupRefs);
            return (
              <div key={o.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <span className="font-mono">{o.id}</span>
                <span className={`px-2 py-0.5 rounded-full border font-medium ${PAYMENT_STATUS_META[r.status].color}`}>
                  {PAYMENT_STATUS_META[r.status].label}
                </span>
                <span className="tabular-nums">
                  应收 {r.expected.amount != null ? `${r.expected.currency} ${r.expected.amount.toFixed(2)}` : '无快照'}
                  {' · '}实付 {r.paid.amount != null ? `${r.paid.currency || ''} ${r.paid.amount.toFixed(2)}` : '未记录'}
                </span>
                {r.anomalies.map((a) => <span key={a} className="text-bad font-semibold">⚠ {a}</span>)}
                <button onClick={() => setVerifyDraft(o)}
                  className="ml-auto px-3 py-2 rounded-control bg-ink text-paper font-bold min-h-[44px]">
                  核销
                </button>
              </div>
            );
          })}
          {verifyQueue.length > 10 && <p className="text-[11px] text-muted">仅显示最早 10 单，处理后自动补位。</p>}
          <p className="text-[11px] text-muted">
            支付通道：{PAYMENT_CHANNELS.map((c) => `${c.label}${c.enabled ? '' : '（未开通）'}`).join(' · ')}
          </p>
        </div>
      )}

      {queueMode && (
        <div className="rounded-card border border-gold/40 bg-paper p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <p className="font-bold text-sm min-w-0">待发货队列 {shipQueue.length ? `${Math.min(queueIdx + 1, shipQueue.length)} / ${shipQueue.length}` : '0 / 0'}（按等待时长排序）</p>
            <button onClick={() => setQueueMode(false)} aria-label="退出队列" className="p-1.5 rounded-control hover:bg-ink/5"><X size={16} /></button>
          </div>
          <div className="h-1.5 rounded-full bg-line overflow-hidden">
            <div className="h-full bg-gold transition-all" style={{ width: `${shipQueue.length ? (Math.min(queueIdx, shipQueue.length) / shipQueue.length) * 100 : 100}%` }} />
          </div>
          {queueOrder ? (
            <div className="space-y-2 text-sm">
              <p className="font-mono text-xs">{queueOrder.id} · {STATUS_META[queueOrder.status].label}
                <span className={isStuck(queueOrder) ? 'text-bad font-bold' : 'text-muted'}> · 已等 {Math.floor(waitHours(queueOrder))} 小时</span></p>
              <p>{queueOrder.items.map((i) => `${i.cn} ×${i.qty}`).join('；')}</p>
              <p className="text-xs text-muted">{(queueOrder as any).shippingAddress || parseOrderNote(queueOrder).address || '地址见备注/联系买家确认'} · {queueOrder.wechatId}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button onClick={() => openShip(queueOrder)} className="px-4 py-2 rounded-control bg-ink text-paper text-xs font-bold inline-flex items-center gap-1.5">
                  <Truck size={14} /> 发货并下一单
                </button>
                <button onClick={() => setQueueIdx((i) => i + 1)} className="px-4 py-2 rounded-control border border-line text-xs font-semibold">跳过</button>
              </div>
            </div>
          ) : <p className="text-sm text-ok font-semibold">待发货已清空，干得漂亮。</p>}
        </div>
      )}

      <div className="grid grid-cols-3 sm:grid-cols-7 gap-2">
        <button onClick={() => setFilter('all')}
          className={`rounded-card border px-2 py-2 text-center ${filter === 'all' ? 'bg-ink text-paper border-ink' : 'bg-paper border-line text-muted'}`}>
          <p className="text-lg font-bold tabular-nums">{orders.length}</p><p className="text-[10px]">全部</p>
        </button>
        {[...FLOW, 'cancelled' as OrderStatus].map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`rounded-card border px-2 py-2 text-center ${filter === s ? 'bg-ink text-paper border-ink' : 'bg-paper border-line text-muted'}`}>
            <p className="text-lg font-bold tabular-nums">{countBy(s)}</p><p className="text-[10px]">{STATUS_META[s].label}</p>
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1 min-w-0">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索订单号 / 邮箱 / 收货人 / 地址 / 微信 ID / 产品 / 运单号…"
            className="w-full pl-9 pr-3 py-2.5 rounded-card border border-line bg-paper text-sm focus:outline-none focus:ring-2 focus:ring-gold/50" />
        </div>
        <button onClick={exportCSV} disabled={!filtered.length}
          className="shrink-0 whitespace-nowrap px-2.5 sm:px-3 py-2.5 rounded-card bg-ink text-gold-soft text-xs font-bold flex items-center gap-1.5 disabled:opacity-40">
          <Download className="w-3.5 h-3.5" /> 导出 CSV
        </button>
      </div>

      <div className="space-y-3">
        {!dbOrders && !dbError && [1, 2, 3].map((i) => (
          <div key={i} className="h-16 rounded-card bg-paper border border-line animate-pulse" />
        ))}
        {dbOrders && filtered.length === 0 && (
          <div className="text-center py-14 text-muted text-sm space-y-3">
            <ClipboardList className="w-12 h-12 mx-auto opacity-30" />
            <p>{search ? `没有找到与「${search}」匹配的订单` : filter === 'prepared' || filter === 'paid' ? '暂无待发货订单，履约没有堵点' : `暂无${filter === 'all' ? '' : STATUS_META[filter].label}订单`}</p>
            {(search || filter !== 'all') && (
              <button onClick={() => { setSearch(''); setFilter('all'); }} className="px-4 py-2 rounded-control border border-line bg-paper text-xs font-semibold">清空筛选看全部</button>
            )}
          </div>
        )}
        <AnimatePresence>
          {filtered.map((order) => (
            <OrderItem key={order.id} order={order}
              reconcile={reconcileOrder(order, dupRefs)}
              onVerify={() => setVerifyDraft(order)}
              onEvidence={() => exportEvidence(order)}
              onDispute={() => markDisputed(order)}
              onSaveTax={(tax) => saveTax(order, tax)}
              profit={expandedId === order.id ? profitOf(order) : null}
              onSaveRefund={(amt) => saveRefund(order, amt)}
              expanded={expandedId === order.id}
              onToggle={() => setExpandedId(expandedId === order.id ? null : order.id)}
              onUpdate={handleUpdate}
              onShip={() => openShip(order)}
              onMail={() => {
                const p = parseOrderNote(order);
                setMailDraft({
                  order, carrier: (order as any).carrier || CARRIERS[0], tracking: order.trackingNumber || '',
                  email: (order as any).buyerEmail || p.email || '', sendMail: true,
                  template: `您好，您的 UNIO AROMA 订单 ${order.id} 已发货。\n承运商：{carrier}\n物流单号：{tracking}\n中国仓直发，预计 7–12 天送达。如有疑问请回复本邮件。`,
                });
              }}
            />
          ))}
        </AnimatePresence>
      </div>

      {verifyDraft && (
        <VerifyModal order={verifyDraft} reconcile={reconcileOrder(verifyDraft, dupRefs)}
          paymentSupported={paymentSupported}
          onClose={() => setVerifyDraft(null)}
          onConfirm={async (form) => { if (await manualVerify(verifyDraft, form)) setVerifyDraft(null); }} />
      )}

      {batchOpen && (
        <BatchTrackingModal orders={orders} onClose={() => setBatchOpen(false)}
          onApply={async (rows, carrier) => {
            let okCount = 0; const fails: string[] = [];
            for (const r of rows) {
              let ok = true;
              if (r.order.status === 'paid') ok = await handleUpdate(r.order.id, 'prepared', { silent: true });
              if (ok) ok = await handleUpdate(r.order.id, 'shipped', { trackingNumber: r.tracking, carrier, silent: true });
              if (ok) okCount++; else fails.push(r.order.id);
            }
            if (okCount) toast.success(`批量发货完成 ${okCount} 单${fails.length ? `，失败 ${fails.length} 单：${fails.join('、')}` : ''}`);
            else toast.error(`批量发货未成功${fails.length ? `：${fails.join('、')}` : ''}，请逐单检查状态`);
            return fails.length === 0;
          }} />
      )}

      {(shipDraft || mailDraft) && (
        <ShipModal draft={(shipDraft || mailDraft)!} mode={shipDraft ? 'ship' : 'mail'} busy={busy}
          carrierSupported={carrierSupported}
          onChange={(d) => (shipDraft ? setShipDraft(d) : setMailDraft(d))}
          onClose={() => { setShipDraft(null); setMailDraft(null); }}
          onConfirm={async () => {
            if (shipDraft) return confirmShip();
            const d = mailDraft!;
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) { toast.error('买家邮箱格式不正确'); return; }
            setBusy(true);
            await sendShippedMail({ ...d, template: d.template.replaceAll('{carrier}', d.carrier).replaceAll('{tracking}', d.tracking.trim()) });
            setBusy(false); setMailDraft(null);
          }} />
      )}
    </div>
  );
}

function BatchTrackingModal({ orders, onClose, onApply }: {
  orders: Order[]; onClose: () => void;
  onApply: (rows: { order: Order; tracking: string }[], carrier: string) => Promise<boolean>;
}) {
  const [text, setText] = useState('');
  const [carrier, setCarrier] = useState(CARRIERS[0]);
  const [busy, setBusy] = useState(false);
  const parsed = useMemo(() => text.split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
    const parts = line.split(/[\t,，\s]+/).filter(Boolean);
    const [orderId, tracking] = parts;
    const order = orders.find((o) => o.id.toLowerCase() === (orderId || '').toLowerCase());
    const problem = !order ? '订单不存在'
      : !tracking || !trackingValid(tracking) ? '运单号格式不正确'
      : !['paid', 'prepared'].includes(order.status) ? `状态为「${STATUS_META[order.status].label}」，不可发货`
      : null;
    return { line, orderId, tracking, order, problem };
  }), [text, orders]);
  const ready = parsed.filter((r) => !r.problem && r.order);
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-ink/40 backdrop-blur-sm px-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="批量粘贴运单号"
        className="w-full max-w-lg rounded-card bg-paper p-5 shadow-dialog border border-line space-y-3 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="font-bold">批量粘贴运单号</p>
          <button onClick={onClose} aria-label="关闭" className="p-1.5 rounded-control hover:bg-ink/5"><X size={16} /></button>
        </div>
        <p className="text-xs text-muted">每行一单：订单号 + 运单号（空格/Tab/逗号分隔），可直接从 Excel 两列粘贴。仅已核销/待配货订单可发货。</p>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} autoFocus
          placeholder={'UO-12345678 YT1234567890\nUO-87654321 YT0987654321'}
          className="w-full px-3 py-2 rounded-control border border-line text-sm font-mono focus:outline-none focus:ring-2 focus:ring-gold/50" />
        <label className="block text-xs font-semibold">承运商（本批统一）
          <select value={carrier} onChange={(e) => setCarrier(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-control border border-line bg-paper text-sm">
            {CARRIERS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        {parsed.length > 0 && (
          <div className="text-xs space-y-1 max-h-40 overflow-y-auto">
            {parsed.map((r, i) => (
              <p key={i} className={r.problem ? 'text-bad' : 'text-ok'}>
                {r.orderId || '?'} → {r.tracking || '（缺运单号）'}{r.problem ? ` · ${r.problem}` : ' · 可发货'}
              </p>
            ))}
          </div>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button onClick={onClose} className="px-4 py-2 rounded-control border border-line text-xs font-semibold">取消</button>
          <button disabled={!ready.length || busy}
            onClick={async () => { setBusy(true); const ok = await onApply(ready.map((r) => ({ order: r.order!, tracking: r.tracking })), carrier); setBusy(false); if (ok) onClose(); }}
            className="px-4 py-2 rounded-control bg-ink text-paper text-xs font-bold disabled:opacity-40">
            {busy ? '发货中…' : `确认发货 ${ready.length} 单`}
          </button>
        </div>
      </div>
    </div>
  );
}

function ShipModal({ draft: d, mode, busy, carrierSupported, onChange, onClose, onConfirm }: {
  draft: ShipDraft; mode: 'ship' | 'mail'; busy: boolean; carrierSupported: boolean | null;
  onChange: (d: ShipDraft) => void; onClose: () => void; onConfirm: () => void;
}) {
  const p = parseOrderNote(d.order);
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-ink/40 backdrop-blur-sm px-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={mode === 'ship' ? '发货确认' : '发货邮件'}
        className="w-full max-w-lg rounded-card bg-paper p-5 shadow-dialog border border-line space-y-3 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="font-bold">{mode === 'ship' ? '发货确认' : '发送发货邮件'} · <span className="font-mono text-sm">{d.order.id}</span></p>
          <button onClick={onClose} aria-label="关闭" className="p-1.5 rounded-control hover:bg-ink/5"><X size={16} /></button>
        </div>
        <p className="text-xs text-muted">
          {d.order.items.map((i) => `${i.cn} ×${i.qty}`).join('；')}
          {' · '}{(d.order as any).shippingAddress || p.address || '地址未结构化，请核对备注'}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-xs font-semibold">承运商
            <select value={d.carrier} onChange={(e) => onChange({ ...d, carrier: e.target.value })}
              className="mt-1 w-full px-3 py-2 rounded-control border border-line bg-paper text-sm">
              {CARRIERS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold">物流单号
            <input value={d.tracking} onChange={(e) => onChange({ ...d, tracking: e.target.value })} autoFocus={mode === 'ship'}
              placeholder="扫码或粘贴单号" onKeyDown={(e) => { if (e.key === 'Enter' && mode === 'ship') onConfirm(); }}
              className={`mt-1 w-full px-3 py-2 rounded-control border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-gold/50 ${d.tracking && !trackingValid(d.tracking) ? 'border-bad' : 'border-line'}`} />
          </label>
        </div>
        {carrierSupported === false && <p className="text-[11px] text-warn">承运商字段待 migration 执行后落库，本次仅随邮件发送。</p>}
        {mode === 'ship' && (
          <label className="flex items-center gap-2 text-xs font-semibold">
            <input type="checkbox" checked={d.sendMail} onChange={(e) => onChange({ ...d, sendMail: e.target.checked })} />
            发货后发送通知邮件
          </label>
        )}
        {(mode === 'mail' || d.sendMail) && (
          <>
            <label className="block text-xs font-semibold">买家邮箱
              <input value={d.email} onChange={(e) => onChange({ ...d, email: e.target.value })}
                placeholder="buyer@example.com"
                className="mt-1 w-full px-3 py-2 rounded-control border border-line text-sm focus:outline-none focus:ring-2 focus:ring-gold/50" />
            </label>
            <label className="block text-xs font-semibold">邮件模板（{'{carrier}'} / {'{tracking}'} 自动替换）
              <textarea value={d.template} onChange={(e) => onChange({ ...d, template: e.target.value })} rows={5}
                className="mt-1 w-full px-3 py-2 rounded-control border border-line text-sm focus:outline-none focus:ring-2 focus:ring-gold/50" />
            </label>
          </>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button onClick={onClose} className="px-4 py-2 rounded-control border border-line text-xs font-semibold">取消</button>
          <button onClick={onConfirm} disabled={busy}
            className="px-4 py-2 rounded-control bg-ink text-paper text-xs font-bold disabled:opacity-40 inline-flex items-center gap-1.5">
            {mode === 'ship' ? <Truck size={14} /> : <Mail size={14} />}
            {busy ? '处理中…' : mode === 'ship' ? '确认发货' : '发送邮件'}
          </button>
        </div>
      </div>
    </div>
  );
}

const OrderItem = React.memo(function OrderItem({ order: o, expanded, onToggle, onUpdate, onShip, onMail, profit, onSaveRefund, reconcile: r, onVerify, onEvidence, onDispute, onSaveTax }: {
  order: Order; expanded: boolean; onToggle: () => void;
  onUpdate: (id: string, status: OrderStatus) => Promise<boolean>;
  onShip: () => void; onMail: () => void;
  profit: OrderProfit | null;
  onSaveRefund: (amount: number) => void;
  reconcile: ReconcileResult;
  onVerify: () => void; onEvidence: () => void; onDispute: () => void;
  onSaveTax: (tax: { taxAmount: string; taxRate: string; destCountry: string }) => void;
}) {
  const [refundInput, setRefundInput] = useState('');
  const [taxForm, setTaxForm] = useState({
    taxAmount: o.taxAmount != null ? String(o.taxAmount) : '',
    taxRate: o.taxRate != null ? String(o.taxRate) : '',
    destCountry: o.destCountry || '',
  });
  const currentStep = FLOW.indexOf(o.status);
  const p = parseOrderNote(o);
  const stuck = isStuck(o);
  const nextBtn = o.status === 'pending'
    ? <ActionBtn onClick={onVerify}><CheckCircle2 size={14} /> 核销</ActionBtn>
    : o.status === 'paid'
    ? <ActionBtn onClick={() => onUpdate(o.id, 'prepared')}><Package size={14} /> 配货</ActionBtn>
    : o.status === 'prepared'
    ? <ActionBtn primary onClick={onShip}><Truck size={14} /> 发货</ActionBtn>
    : o.status === 'shipped'
    ? <ActionBtn onClick={() => onUpdate(o.id, 'delivered')}><CheckCircle2 size={14} /> 收货</ActionBtn>
    : null;
  return (
    <motion.div layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
      className={`bg-paper rounded-card border shadow-card overflow-hidden ${stuck || r.anomalies.length ? 'border-bad/50' : 'border-line'}`}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 px-3.5 sm:px-4 py-3">
        <button onClick={onToggle} aria-expanded={expanded} className="flex items-center gap-2.5 sm:gap-3 min-w-[150px] flex-1 text-left">
          <span className={`w-2 h-2 rounded-full ${STATUS_META[o.status].dot} shrink-0`} />
          <span className="min-w-0">
            <span className="block font-mono text-xs truncate">{o.id}
              {stuck && <span className="ml-2 text-bad font-bold">已等 {Math.floor(waitHours(o))} 小时</span>}
            </span>
            <span className="block text-[11px] text-muted truncate">
              {new Date(o.createdAt).toLocaleString('zh-CN')} · {o.items.map((i) => `${i.cn}×${i.qty}`).join('、')}
            </span>
          </span>
        </button>
        <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium shrink-0 ${STATUS_META[o.status].color}`}>
          {STATUS_META[o.status].label}
        </span>
        <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium shrink-0 ${PAYMENT_STATUS_META[r.status].color}`}
          title={r.anomalies.join('；') || undefined}>
          {PAYMENT_STATUS_META[r.status].label}{r.anomalies.length ? ' · 对账异常' : ''}
        </span>
        {(o.currency || String(o.note || '').includes('线下支付待核销')) && (
          <span className="text-[10px] px-2 py-0.5 rounded-full border border-line bg-ink/5 text-muted font-medium shrink-0">
            {o.currency === 'USD' ? '美国 · USD' : '中国 · CNY'}{String(o.note || '').includes('线下支付待核销') ? ' · 线下待核销' : ''}
          </span>
        )}
        <span className="font-bold text-sm tabular-nums shrink-0">
          {p.amountUsd != null ? `$${p.amountUsd.toFixed(2)}` : `¥${o.totalPrice.toFixed(2)}`}
        </span>
        <span className="ml-auto sm:ml-0 inline-flex">{nextBtn}</span>
        <button onClick={onToggle} aria-label={expanded ? '收起订单详情' : '展开订单详情'}
          className="p-1.5 rounded-control hover:bg-ink/5 shrink-0">
          <ChevronRight size={16} className={`transition-transform ${expanded ? 'rotate-90' : ''}`} />
        </button>
      </div>

      {expanded && (
        <div className="px-4 pb-4 border-t border-line pt-3 space-y-3">
          {/* 只读生命周期时间轴：不可点击，改状态只走明确按钮，防误触 */}
          <div className="flex justify-between items-center text-[10px] py-2 relative" aria-label="订单进度（只读）">
            <div className="absolute top-5 left-4 right-4 h-0.5 bg-line" />
            {FLOW.map((status, idx) => {
              const done = o.status !== 'cancelled' && idx <= currentStep;
              return (
                <div key={status} className={`flex flex-col items-center gap-1 z-10 ${done ? 'text-ok' : 'text-muted'}`}>
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center border-2 ${done ? 'bg-ok border-ok text-white' : 'bg-paper border-line'}`}>
                    {done && <CheckCircle2 className="w-3 h-3" />}
                  </div>
                  <span>{STATUS_META[status].label}</span>
                </div>
              );
            })}
          </div>

          <div className="bg-ink/[0.03] rounded-control p-3 space-y-1.5">
            {o.items.map((i) => (
              <div key={i.code + i.price} className="flex justify-between text-xs">
                <span className="text-muted"><span className="font-mono text-[10px] text-gold">{i.code}</span> {i.cn} × {i.qty}</span>
                <span className="font-medium tabular-nums">{i.price}</span>
              </div>
            ))}
            <div className="flex justify-between text-xs pt-1 border-t border-line">
              <span className="text-muted">订单金额</span>
              <span className="font-bold tabular-nums">
                ¥{o.totalPrice.toFixed(2)}{p.amountUsd != null && <span className="text-muted font-medium"> · PayPal 实付 ${p.amountUsd.toFixed(2)} USD</span>}
              </span>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            <div className="flex gap-2"><dt className="text-muted shrink-0">联系方式</dt><dd className="break-all">{o.wechatId || '—'}</dd></div>
            <div className="flex gap-2"><dt className="text-muted shrink-0">买家邮箱</dt><dd className="break-all">{(o as any).buyerEmail || p.email || '未记录（发货时填写）'}</dd></div>
            <div className="flex gap-2 sm:col-span-2"><dt className="text-muted shrink-0">收货地址</dt><dd className="break-all">{(o as any).shippingAddress || p.address || '未结构化记录，请核对备注'}</dd></div>
            {p.paypalId && <div className="flex gap-2"><dt className="text-muted shrink-0">PayPal 单号</dt><dd className="font-mono break-all">{p.paypalId}</dd></div>}
            {o.trackingNumber && (
              <div className="flex gap-2"><dt className="text-muted shrink-0">物流单号</dt>
                <dd className="font-mono break-all">{(o as any).carrier ? `${(o as any).carrier} · ` : ''}{o.trackingNumber}</dd></div>
            )}
            {stuck && <div className="flex gap-2 text-bad font-semibold"><dt className="shrink-0 inline-flex items-center gap-1"><Clock size={12} />等待</dt><dd>已等 {Math.floor(waitHours(o))} 小时，超 24 小时请优先处理</dd></div>}
            {o.note && <div className="flex gap-2 sm:col-span-2"><dt className="text-muted shrink-0">备注</dt><dd className="break-all">{o.note}</dd></div>}
          </dl>

          <div className={`rounded-control p-3 space-y-1.5 ${r.anomalies.length ? 'bg-bad/[0.04] border border-bad/30' : 'bg-ink/[0.03]'}`}>
            <p className="text-xs font-semibold">支付核销（{PAYMENT_STATUS_META[r.status].label}）</p>
            <div className="flex justify-between text-xs">
              <span className="text-muted">应收快照</span>
              <span className="tabular-nums">{r.expected.amount != null ? `${r.expected.currency} ${r.expected.amount.toFixed(2)}` : '无快照（存量单）'}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted">实付（{r.paid.channel || '通道未记录'}）</span>
              <span className="tabular-nums">{r.paid.amount != null ? `${r.paid.currency || ''} ${r.paid.amount.toFixed(2)}` : '未记录'}{r.paid.ref ? ` · 单号 ${r.paid.ref}` : ''}</span>
            </div>
            {o.verifiedAt && (
              <p className="text-[11px] text-muted">核销于 {new Date(o.verifiedAt).toLocaleString('zh-CN')}{o.verifiedBy ? ` · ${o.verifiedBy}` : ''}</p>
            )}
            {r.anomalies.map((a) => <p key={a} className="text-xs text-bad font-semibold">⚠ {a}</p>)}
            <div className="flex flex-wrap gap-2 pt-1">
              {(r.status === 'pending_verify' || r.anomalies.length > 0) && o.status === 'pending' && (
                <ActionBtn primary onClick={onVerify}><CheckCircle2 size={14} /> 手动核销</ActionBtn>
              )}
              <ActionBtn onClick={onEvidence}><Download size={14} /> 争议证据包</ActionBtn>
              {r.status !== 'disputed' && r.paid.channel && (
                <button onClick={onDispute}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-control border border-bad/30 text-bad text-xs font-medium hover:bg-bad/5 min-h-[44px]">
                  标记争议
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-line">
              <span className="text-[11px] text-muted">税务记录（只记录不申报）</span>
              <input value={taxForm.destCountry} onChange={(e) => setTaxForm({ ...taxForm, destCountry: e.target.value })}
                placeholder="目的地国家" className="px-2.5 py-2 rounded-control border border-line bg-paper text-xs w-28 min-h-[44px]" />
              <input value={taxForm.taxRate} onChange={(e) => setTaxForm({ ...taxForm, taxRate: e.target.value })}
                type="number" min="0" step="0.1" placeholder="税率%"
                className="px-2.5 py-2 rounded-control border border-line bg-paper text-xs w-24 min-h-[44px]" />
              <input value={taxForm.taxAmount} onChange={(e) => setTaxForm({ ...taxForm, taxAmount: e.target.value })}
                type="number" min="0" step="0.01" placeholder="税额"
                className="px-2.5 py-2 rounded-control border border-line bg-paper text-xs w-24 min-h-[44px]" />
              <button onClick={() => onSaveTax(taxForm)}
                className="px-3 min-h-[44px] rounded-control border border-line bg-paper text-xs font-semibold">
                保存税务记录
              </button>
            </div>
          </div>

          {profit && (
            <div className="bg-ink/[0.03] rounded-control p-3 space-y-1.5">
              <p className="text-xs font-semibold">单单利润（{profit.currency} · 估算口径）</p>
              <div className="flex justify-between text-xs">
                <span className="text-muted">实收收入</span>
                <span className="font-medium tabular-nums">{profit.currency === 'USD' ? '$' : '¥'}{profit.revenue.toFixed(2)}</span>
              </div>
              {profit.lines.map((l) => (
                <div key={l.label} className="flex justify-between text-xs">
                  <span className="text-muted">− {l.label}{l.note ? `（${l.note}）` : ''}</span>
                  <span className="tabular-nums">{profit.currency === 'USD' ? '$' : '¥'}{l.amount.toFixed(2)}</span>
                </div>
              ))}
              <div className="flex justify-between text-sm pt-1.5 border-t border-line">
                <span className="font-semibold">估算利润{profit.marginRate != null ? `（利润率 ${(profit.marginRate * 100).toFixed(1)}%）` : ''}</span>
                <span className={`font-bold tabular-nums ${profit.profit >= 0 ? 'text-ok' : 'text-bad'}`}>
                  {profit.currency === 'USD' ? '$' : '¥'}{profit.profit.toFixed(2)}
                </span>
              </div>
              {profit.caveats.length > 0 && (
                <p className="text-[11px] text-muted leading-relaxed">口径：{profit.caveats.join('；')}</p>
              )}
              <div className="flex items-center gap-2 pt-1">
                <input value={refundInput} onChange={(e) => setRefundInput(e.target.value)}
                  type="number" min="0" step="0.01" placeholder={`登记退款（${profit.currency}）`}
                  className="px-2.5 py-2 rounded-control border border-line bg-paper text-xs w-36 min-h-[44px]" />
                <button disabled={!(Number(refundInput) >= 0) || refundInput === ''}
                  onClick={() => { onSaveRefund(Number(refundInput)); setRefundInput(''); }}
                  className="px-3 min-h-[44px] rounded-control border border-line bg-paper text-xs font-semibold disabled:opacity-40">
                  保存退款
                </button>
                {Number(o.refundAmount || 0) > 0 && (
                  <span className="text-[11px] text-muted">已登记退款 {profit.currency === 'USD' ? '$' : '¥'}{Number(o.refundAmount).toFixed(2)}</span>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {o.status === 'paid' && <ActionBtn primary onClick={onShip}><Truck size={14} /> 直接发货</ActionBtn>}
            {(o.status === 'shipped' || o.status === 'delivered') && (
              <ActionBtn onClick={onMail}><Mail size={14} /> 发货邮件</ActionBtn>
            )}
            {(o.status === 'pending' || o.status === 'paid' || o.status === 'prepared') && (
              <button onClick={() => onUpdate(o.id, 'cancelled')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-control border border-bad/30 text-bad text-xs font-medium hover:bg-bad/5">
                <XCircle size={14} /> 取消订单
              </button>
            )}
            {o.status === 'cancelled' && <span className="text-[11px] text-muted">该订单已取消</span>}
            {o.status === 'delivered' && <span className="text-[11px] text-ok">已完成交易</span>}
          </div>
        </div>
      )}
    </motion.div>
  );
});

function ActionBtn({ children, onClick, primary }: { children: React.ReactNode; onClick: () => void; primary?: boolean }) {
  return (
    <button onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-control border text-xs font-semibold shrink-0 transition-colors ${
        primary ? 'bg-ink text-paper border-ink hover:bg-ink-soft' : 'bg-paper text-ink border-line hover:border-gold'}`}>
      {children}
    </button>
  );
}

/** 手动核销弹窗：对账对照 + 实收登记，异常标红强制确认（confirmDialog 在 manualVerify） */
function VerifyModal({ order: o, reconcile: r, paymentSupported, onClose, onConfirm }: {
  order: Order; reconcile: ReconcileResult; paymentSupported: boolean | null;
  onClose: () => void;
  onConfirm: (form: { channel: string; ref: string; amount: string; currency: string }) => Promise<void>;
}) {
  const [form, setForm] = useState({
    channel: r.paid.channel || (o.currency === 'USD' ? 'paypal' : 'offline'),
    ref: r.paid.ref || '',
    amount: r.paid.amount != null ? String(r.paid.amount) : (r.expected.amount != null ? String(r.expected.amount) : ''),
    currency: r.paid.currency || r.expected.currency,
  });
  const [busy, setBusy] = useState(false);
  const [serverCheck, setServerCheck] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  /** 服务端查 PayPal 订单（/api/paypal/verify-order，未配置 secret 时人话提示） */
  const checkPayPalServer = async () => {
    setChecking(true); setServerCheck(null);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const resp = await fetch('/api/paypal/verify-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sess.session?.access_token || ''}`,
        },
        body: JSON.stringify({ paypalOrderId: form.ref.trim() }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) { setServerCheck(data.error || `查询失败（HTTP ${resp.status}）`); return; }
      setServerCheck(
        `PayPal 状态 ${data.status}${data.captureStatus ? ` · 捕获 ${data.captureStatus}` : ''}` +
        `${data.amount != null ? ` · ${data.currency} ${Number(data.amount).toFixed(2)}` : ''}` +
        `${data.payerEmail ? ` · ${data.payerEmail}` : ''}`,
      );
      if (data.amount != null) {
        setForm((f) => ({ ...f, amount: String(data.amount), currency: data.currency || f.currency }));
      }
    } catch {
      setServerCheck('查询失败，请检查网络后重试');
    } finally { setChecking(false); }
  };
  const amountNum = Number(form.amount);
  const mismatch = form.amount !== '' && r.expected.amount != null
    && form.currency === r.expected.currency
    && Math.abs(amountNum - r.expected.amount) > 0.01;
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-ink/40 backdrop-blur-sm px-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="手动核销"
        className="w-full max-w-lg rounded-card bg-paper p-5 shadow-dialog border border-line space-y-3 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="font-bold">手动核销 · <span className="font-mono text-sm">{o.id}</span></p>
          <button onClick={onClose} aria-label="关闭" className="p-1.5 rounded-control hover:bg-ink/5"><X size={16} /></button>
        </div>
        <div className={`rounded-control p-3 text-xs space-y-1 ${r.anomalies.length ? 'bg-bad/[0.04] border border-bad/30' : 'bg-ink/[0.03]'}`}>
          <p>应收快照：<span className="font-semibold tabular-nums">{r.expected.amount != null ? `${r.expected.currency} ${r.expected.amount.toFixed(2)}` : '无快照（存量单）'}</span>
            {' · '}订单记录实付：<span className="font-semibold tabular-nums">{r.paid.amount != null ? `${r.paid.currency || ''} ${r.paid.amount.toFixed(2)}` : '未记录'}</span></p>
          {r.anomalies.map((a) => <p key={a} className="text-bad font-semibold">⚠ {a}</p>)}
          {!r.anomalies.length && <p className="text-ok font-semibold">对账无异常</p>}
        </div>
        <p className="text-[11px] text-muted leading-relaxed">
          请先到 PayPal / 收款账户核对实际到账，再登记实收核销。webhook 服务端核验在 Vercel 填好 PayPal secret 后自动生效；
          也可点「服务端查 PayPal」即时核对，手动核销全程审计留痕。
          {paymentSupported === false && ' 支付字段待 migration 20261229050000 执行，本次核销结论追加进订单备注留痕。'}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-xs font-semibold">支付通道
            <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })}
              className="mt-1 w-full px-3 py-2 rounded-control border border-line bg-paper text-sm min-h-[44px]">
              {PAYMENT_CHANNELS.map((c) => (
                <option key={c.id} value={c.id} disabled={!c.enabled}>
                  {c.label}{c.enabled ? '' : '（未开通）'}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold">交易单号
            <input value={form.ref} onChange={(e) => setForm({ ...form, ref: e.target.value })}
              placeholder="PayPal 订单号/流水号"
              className="mt-1 w-full px-3 py-2 rounded-control border border-line text-sm font-mono min-h-[44px]" />
          </label>
          <label className="block text-xs font-semibold">实收金额
            <input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })}
              type="number" min="0" step="0.01" autoFocus
              className={`mt-1 w-full px-3 py-2 rounded-control border text-sm tabular-nums min-h-[44px] ${mismatch ? 'border-bad' : 'border-line'}`} />
          </label>
          <label className="block text-xs font-semibold">实收币种
            <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}
              className="mt-1 w-full px-3 py-2 rounded-control border border-line bg-paper text-sm min-h-[44px]">
              <option value="USD">USD</option>
              <option value="CNY">CNY</option>
            </select>
          </label>
        </div>
        {mismatch && (
          <p className="text-xs text-bad font-semibold">
            ⚠ 登记实收与应收差 {(amountNum - (r.expected.amount || 0)).toFixed(2)}，核销时将强制二次确认
          </p>
        )}
        {form.channel === 'paypal' && form.ref.trim() && (
          <div className="flex items-center gap-2 flex-wrap">
            <button type="button" disabled={checking} onClick={checkPayPalServer}
              className="px-3 py-2 rounded-control border border-line text-xs font-semibold min-h-[44px] disabled:opacity-40">
              {checking ? '查询中…' : '服务端查 PayPal'}
            </button>
            {serverCheck && <p className="text-xs text-muted">{serverCheck}</p>}
          </div>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button onClick={onClose} className="px-4 py-2 rounded-control border border-line text-xs font-semibold min-h-[44px]">取消</button>
          <button disabled={busy || form.amount === '' || !(amountNum >= 0)}
            onClick={async () => { setBusy(true); await onConfirm(form); setBusy(false); }}
            className="px-4 py-2 rounded-control bg-ink text-paper text-xs font-bold disabled:opacity-40 min-h-[44px] inline-flex items-center gap-1.5">
            <CheckCircle2 size={14} /> {busy ? '核销中…' : '确认核销'}
          </button>
        </div>
      </div>
    </div>
  );
}

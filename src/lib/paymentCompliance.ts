import type { Order } from '../types';

/**
 * 支付核销 + 合规（2026-12-29 支付核销+合规批）
 *
 * 背景：PayPal 收款此前只靠前端把「PayPal 已付款 $X USD / PayPal 订单号」
 * 写进 orders.note，后台点「核销」即放行——无服务端 webhook 核验
 * （无 PayPal secret，不硬接）、无金额/币种对账、异常单无标红队列。
 * 本模块提供结构预留 + 手动核销强化：
 * 1) 支付状态机（与履约状态 status 分离）：unpaid → pending_verify →
 *    verified / partial / disputed / refunded / failed。
 * 2) 对账校验：实付金额/币种 vs 订单快照（revenue_amount/锁定币种），
 *    不符即异常，进待核销队列标红，核销时强制二次确认。
 * 3) 争议证据包：订单/支付/发货/物流/沟通/审计一键打包下载（Markdown）。
 * 4) 第二支付通道配置占位：灰置未开通，绝不伪造可用。
 * 5) 功效宣称合规扫描：医疗/治疗类禁用词（中英）扫商品文案。
 * migration 20261229050000 执行后支付/税务字段正式落库；未执行时
 * 从 note 解析降级运行，核销结论追加进 note 留痕。
 */

export type PaymentStatus =
  | 'unpaid' | 'pending_verify' | 'verified' | 'partial'
  | 'disputed' | 'refunded' | 'failed';

export const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; color: string }> = {
  unpaid: { label: '未付款', color: 'bg-black/5 text-muted border-line' },
  pending_verify: { label: '待核销', color: 'bg-warn/10 text-warn border-warn/30' },
  verified: { label: '已核销', color: 'bg-ok/10 text-ok border-ok/30' },
  partial: { label: '部分付款/退款', color: 'bg-warn/10 text-warn border-warn/30' },
  disputed: { label: '争议中', color: 'bg-bad/10 text-bad border-bad/40' },
  refunded: { label: '已退款', color: 'bg-black/5 text-muted border-line' },
  failed: { label: '支付失败', color: 'bg-bad/10 text-bad border-bad/40' },
};

/** 支付状态机允许流转（手动核销/争议登记走此表，防乱跳） */
export const PAYMENT_FLOW: Record<PaymentStatus, PaymentStatus[]> = {
  unpaid: ['pending_verify', 'verified', 'failed'],
  pending_verify: ['verified', 'partial', 'failed', 'disputed'],
  verified: ['partial', 'refunded', 'disputed'],
  partial: ['verified', 'refunded', 'disputed'],
  disputed: ['verified', 'refunded', 'partial'],
  refunded: [],
  failed: ['pending_verify', 'unpaid'],
};

/** 支付通道配置：第二通道仅占位灰置，资质/密钥到位前绝不伪造开通 */
export const PAYMENT_CHANNELS = [
  { id: 'paypal', label: 'PayPal（USD）', enabled: true, note: '现行通道；webhook 服务端核验已接入代码，Vercel 填 PAYPAL_CLIENT_SECRET/PAYPAL_WEBHOOK_ID 后生效' },
  { id: 'offline', label: '线下支付（CNY）', enabled: true, note: '中国市场现行方式，客服确认收款后后台核销' },
  { id: 'wechat', label: '微信支付', enabled: false, note: '待中国企业资质，未开通' },
  { id: 'alipay', label: '支付宝', enabled: false, note: '待中国企业资质，未开通' },
  { id: 'stripe', label: 'Stripe（第二海外通道）', enabled: false, note: '预留占位，未开通；PayPal 单点故障时的备选' },
] as const;

export interface ParsedPayment {
  channel: 'paypal' | 'offline' | null;
  paidAmount: number | null;
  paidCurrency: 'USD' | 'CNY' | null;
  paymentRef: string | null;
  offlinePending: boolean;
}

/** 从 note 解析支付信息（migration 前的存量订单 + 降级口径） */
export function parsePaymentNote(o: Order): ParsedPayment {
  const note = o.note || '';
  const usd = note.match(/PayPal 已付款 \$([0-9]+(?:\.[0-9]+)?) USD/);
  const ref = note.match(/PayPal 订单号\s*([A-Za-z0-9-]+)/);
  const offline = note.match(/线下支付待核销\s*·\s*CNY\s*¥?([0-9]+(?:\.[0-9]+)?)/);
  if (usd || ref) {
    return {
      channel: 'paypal',
      paidAmount: usd ? Number(usd[1]) : null,
      paidCurrency: 'USD',
      paymentRef: ref ? ref[1] : null,
      offlinePending: false,
    };
  }
  if (offline || note.includes('线下支付待核销')) {
    return {
      channel: 'offline',
      paidAmount: offline ? Number(offline[1]) : null,
      paidCurrency: 'CNY',
      paymentRef: null,
      offlinePending: true,
    };
  }
  return { channel: null, paidAmount: null, paidCurrency: null, paymentRef: null, offlinePending: false };
}

/** 订单应收快照：revenue_amount（下单锁定，订单币种）优先，缺失按币种回退 */
export function expectedAmount(o: Order): { amount: number | null; currency: 'USD' | 'CNY' } {
  const currency = (o.currency === 'USD' ? 'USD' : 'CNY') as 'USD' | 'CNY';
  if (o.revenueAmount != null && Number(o.revenueAmount) > 0) {
    return { amount: Number(o.revenueAmount), currency };
  }
  if (currency === 'CNY') return { amount: Number(o.totalPrice) || null, currency };
  return { amount: null, currency }; // USD 存量单无快照时以 PayPal 实付为准，不臆造应收
}

/** 支付状态推导：结构化字段优先，存量单按 note+履约状态推导 */
export function derivePaymentStatus(o: Order): PaymentStatus {
  if (o.paymentStatus && o.paymentStatus in PAYMENT_STATUS_META) return o.paymentStatus;
  const p = parsePaymentNote(o);
  const refund = Number(o.refundAmount || 0);
  const exp = expectedAmount(o);
  if (refund > 0 && exp.amount != null && refund >= exp.amount - 0.005) return 'refunded';
  if (refund > 0) return 'partial';
  if (o.status === 'cancelled') return p.channel ? 'disputed' : 'unpaid';
  if (p.channel && o.status === 'pending') return 'pending_verify';
  if (p.channel) return 'verified';
  return 'unpaid';
}

export interface ReconcileResult {
  status: PaymentStatus;
  expected: { amount: number | null; currency: 'USD' | 'CNY' };
  paid: { amount: number | null; currency: string | null; channel: string | null; ref: string | null };
  anomalies: string[];
}

/**
 * 对账校验：实付 vs 快照。异常即标红进待核销队列，核销需二次确认。
 * duplicateRefs：全表重复的 PayPal 单号集合（同号多单=疑似串单/伪造）。
 */
export function reconcileOrder(o: Order, duplicateRefs?: Set<string>): ReconcileResult {
  const p = parsePaymentNote(o);
  const exp = expectedAmount(o);
  const paidAmount = o.paidAmount != null ? Number(o.paidAmount) : p.paidAmount;
  const paidCurrency = o.paidCurrency || p.paidCurrency;
  const channel = o.paymentChannel || p.channel;
  const ref = o.paymentRef || p.paymentRef;
  const anomalies: string[] = [];

  if (channel === 'paypal' && !ref) anomalies.push('PayPal 付款无订单号，无法与 PayPal 后台对账');
  if (ref && duplicateRefs?.has(ref)) anomalies.push(`PayPal 单号 ${ref} 在多笔订单重复出现，疑似串单`);
  if (paidCurrency && exp.amount != null && paidCurrency !== exp.currency) {
    anomalies.push(`实付币种 ${paidCurrency} 与订单锁定币种 ${exp.currency} 不一致`);
  }
  if (paidAmount != null && exp.amount != null && paidCurrency === exp.currency
      && Math.abs(paidAmount - exp.amount) > 0.01) {
    anomalies.push(`实付 ${paidCurrency === 'USD' ? '$' : '¥'}${paidAmount.toFixed(2)} 与订单应收 ${exp.currency === 'USD' ? '$' : '¥'}${exp.amount.toFixed(2)} 差 ${(paidAmount - exp.amount).toFixed(2)}`);
  }
  if (channel && o.status === 'cancelled') anomalies.push('已付款订单被取消，确认是否已退款');
  const refund = Number(o.refundAmount || 0);
  if (exp.amount != null && refund > exp.amount + 0.005) anomalies.push('登记退款超过订单应收，核对退款登记');
  if (p.offlinePending && o.currency === 'USD') anomalies.push('线下支付单币种为 USD，与中国市场 CNY 口径不符');
  if (channel === 'paypal' && o.currency === 'CNY') anomalies.push('PayPal 付款但订单币种锁定 CNY，核对市场/币种快照');

  return {
    status: derivePaymentStatus(o),
    expected: exp,
    paid: { amount: paidAmount, currency: paidCurrency, channel, ref },
    anomalies,
  };
}

/** 全表重复 PayPal 单号集合 */
export function duplicatePaymentRefs(orders: Order[]): Set<string> {
  const seen = new Map<string, number>();
  orders.forEach((o) => {
    const ref = o.paymentRef || parsePaymentNote(o).paymentRef;
    if (ref) seen.set(ref, (seen.get(ref) || 0) + 1);
  });
  return new Set([...seen.entries()].filter(([, n]) => n > 1).map(([r]) => r));
}

/** 待核销队列口径：待核销状态或有对账异常且未终结 */
export function needsPaymentVerify(o: Order, duplicateRefs?: Set<string>): boolean {
  if (o.status === 'cancelled' || o.note?.startsWith('到货提醒')) return false;
  const r = reconcileOrder(o, duplicateRefs);
  return r.status === 'pending_verify' || r.status === 'disputed' || r.anomalies.length > 0;
}

// ============================================================
// 功效宣称合规扫描
// ============================================================

/** 医疗/治疗类禁用词（中英）：精油不得宣称治疗疾病，命中进待关注 */
export const CLAIM_WORDS = [
  '治疗', '治愈', '疗效', '抗癌', '降血压', '降血糖', '降血脂', '消炎杀菌',
  '药用', '根治', '特效', '医治', '诊治', '处方', '杀菌消毒', '抗病毒',
  'cure', 'cures', 'treats', 'treatment for', 'anti-cancer', 'anticancer',
  'lowers blood pressure', 'medical grade', 'clinically proven',
] as const;

export interface ClaimHit { field: string; word: string; snippet: string }

const CLAIM_FIELDS: { key: string; label: string }[] = [
  { key: 'name_cn', label: '中文名' }, { key: 'display_name', label: '展示名' },
  { key: 'name_en', label: '英文名' }, { key: 'short_desc', label: '短描述' },
  { key: 'description', label: '详细描述' }, { key: 'benefits', label: '功效' },
  { key: 'usage', label: '使用说明' },
];

/** 扫商品文案禁用词，返回命中清单（字段/词/上下文片段） */
export function scanClaims(product: Record<string, any>): ClaimHit[] {
  const hits: ClaimHit[] = [];
  for (const { key, label } of CLAIM_FIELDS) {
    const raw = product?.[key];
    const text = Array.isArray(raw) ? raw.join(' ') : String(raw || '');
    if (!text) continue;
    const lower = text.toLowerCase();
    for (const w of CLAIM_WORDS) {
      // cure/cures 类包含关系去重：已被更长词命中同字段则跳过
      if (hits.some((h) => h.field === label && h.word.toLowerCase().includes(w.toLowerCase()))) continue;
      const idx = lower.indexOf(w.toLowerCase());
      if (idx >= 0) {
        hits.push({
          field: label, word: w,
          snippet: text.slice(Math.max(0, idx - 12), idx + w.length + 12).replace(/\s+/g, ' '),
        });
      }
    }
  }
  return hits;
}

// ============================================================
// 争议证据包
// ============================================================

export interface AuditEntry { action: string; created_at: string; details?: any }

/** 生成争议证据包（Markdown）：PayPal 争议举证所需订单/支付/发货/沟通全量 */
export function buildDisputeEvidencePack(
  o: Order,
  opts: { audit?: AuditEntry[]; batchTrace?: string[]; generatedBy?: string } = {},
): string {
  const r = reconcileOrder(o);
  const p = parsePaymentNote(o);
  const missing: string[] = [];
  if (!r.paid.ref && r.paid.channel === 'paypal') missing.push('PayPal 交易单号');
  if (!o.trackingNumber) missing.push('物流单号');
  if (!(o as any).shippingAddress && !p) missing.push('结构化收货地址');
  if (!(o as any).buyerEmail) missing.push('买家邮箱');
  const lines = [
    `# UNIO AROMA 争议证据包 · 订单 ${o.id}`,
    ``,
    `生成时间：${new Date().toLocaleString('zh-CN')}${opts.generatedBy ? ` · 操作人：${opts.generatedBy}` : ''}`,
    `用途：PayPal 争议/拒付举证。以下为系统记录快照，提交前请人工核对。`,
    ``,
    `## 订单`,
    `- 订单号：${o.id}`,
    `- 下单时间：${new Date(o.createdAt).toLocaleString('zh-CN')}`,
    `- 履约状态：${o.status} · 支付状态：${PAYMENT_STATUS_META[r.status].label}`,
    `- 市场/币种：${o.currency || '未锁定（存量单）'}${o.channel ? ` · 渠道：${o.channel}` : ''}`,
    `- 商品：`,
    ...o.items.map((i) => `  - ${i.code} ${i.cn}${i.en ? ` / ${i.en}` : ''} ×${i.qty}（单价 ${i.price}）`),
    `- 订单金额：¥${Number(o.totalPrice).toFixed(2)}${o.couponCode ? ` · 优惠券 ${o.couponCode} 抵扣 ${Number(o.couponDiscount || 0).toFixed(2)}` : ''}`,
    `- 应收快照：${r.expected.amount != null ? `${r.expected.currency} ${r.expected.amount.toFixed(2)}` : '无快照（存量单）'}`,
    ``,
    `## 支付`,
    `- 通道：${r.paid.channel || '未记录'}`,
    `- 实付：${r.paid.amount != null ? `${r.paid.currency || ''} ${r.paid.amount.toFixed(2)}` : '未记录'}`,
    `- 交易单号：${r.paid.ref || '未记录'}`,
    `- 核销：${o.verifiedAt ? `${new Date(o.verifiedAt).toLocaleString('zh-CN')}${o.verifiedBy ? ` · ${o.verifiedBy}` : ''}` : '未结构化记录（存量单按状态推导）'}`,
    `- 登记退款：${Number(o.refundAmount || 0).toFixed(2)}`,
    ...(r.anomalies.length ? [`- 对账异常：`, ...r.anomalies.map((a) => `  - ${a}`)] : [`- 对账：无异常`]),
    ``,
    `## 收货与发货`,
    `- 联系方式：${o.wechatId || '—'}`,
    `- 买家邮箱：${(o as any).buyerEmail || '未记录'}`,
    `- 收货人：${(o as any).recipientName || '未记录'}`,
    `- 收货地址：${(o as any).shippingAddress || '未结构化记录，见备注'}`,
    `- 承运商/物流单号：${(o as any).carrier || '未记录'} / ${o.trackingNumber || '未发货'}`,
    ...(opts.batchTrace?.length ? [`- 发货批次追溯：${opts.batchTrace.join('、')}`] : []),
    ``,
    `## 税务记录（仅记录，不作申报计算）`,
    `- 目的地国家：${o.destCountry || '未记录'} · 税率：${o.taxRate != null ? `${o.taxRate}%` : '未记录'} · 税额：${o.taxAmount != null ? Number(o.taxAmount).toFixed(2) : '未记录'}`,
    ``,
    `## 沟通与备注`,
    `- 订单备注：${o.note || '无'}`,
    ``,
    `## 操作审计`,
    ...(opts.audit?.length
      ? opts.audit.map((a) => `- ${new Date(a.created_at).toLocaleString('zh-CN')} · ${a.action}${a.details ? ` · ${JSON.stringify(a.details)}` : ''}`)
      : [`- 无审计记录（或审计表不可读）`]),
    ``,
    `## 证据缺口清单（提交争议前补齐）`,
    ...(missing.length ? missing.map((m) => `- [ ] ${m}`) : [`- 无明显缺口`]),
    `- [ ] 物流轨迹截图（承运商官网）`,
    `- [ ] 与买家沟通记录截图（如有）`,
    ``,
  ];
  return lines.join('\n');
}

export function downloadTextFile(filename: string, text: string) {
  const blob = new Blob(['\ufeff' + text], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

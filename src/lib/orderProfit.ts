import type { Order } from '../types';
import { parseCnyPrice } from './useCurrency';

/**
 * 单单利润（2026-12-29）：收入 − 商品成本 − 运费成本 − 支付费估算 − 佣金 − 退款。
 * 分币种计算、绝不混加：USD 单全程美元（成本 CNY 按暂定汇率折算并明示），
 * CNY 单全程人民币。缺数据（成本/规格/实收）逐项明示估算口径，不臆造精确值。
 * 配置来自 order_profit_config（暂定值后台可改），未就绪时用同口径默认值。
 */
export interface ProfitConfig {
  paypalFeeRate: number;
  paypalFeeFixedUsd: number;
  fxUsdCny: number;
  shipCostUsd: number;
  shipCostCny: number;
}

export const DEFAULT_PROFIT_CONFIG: ProfitConfig = {
  paypalFeeRate: 0.044, paypalFeeFixedUsd: 0.3, fxUsdCny: 7.2,
  shipCostUsd: 12, shipCostCny: 86,
};

export interface ProfitLine { label: string; amount: number; note?: string }
export interface OrderProfit {
  currency: 'USD' | 'CNY';
  /** 实收收入（订单币种，含运费收入、已扣优惠券） */
  revenue: number;
  lines: ProfitLine[]; // 扣减项（正数表示扣减额）
  profit: number;
  marginRate: number | null;
  /** 估算/缺数据说明，逐条明示 */
  caveats: string[];
  /** 成本是否完整（false=有商品缺成本/规格，利润偏高仅供参考） */
  costComplete: boolean;
}

/** 价格串解析规格 ml：¥580/5ml → 5；¥216/件 → null（件装无 ml 成本口径） */
export function specMlOf(priceStr: string): number | null {
  const m = String(priceStr || '').match(/\/\s*([0-9]+(?:\.[0-9]+)?)\s*ml/i);
  return m ? Number(m[1]) : null;
}

export function computeOrderProfit(
  order: Order,
  opts: {
    /** code → cost_per_liter（CNY/升，后台 admin_product_costs） */
    costPerLiterByCode: Map<string, number>;
    /** 本单佣金（commissions 台账；amount 与 currency） */
    commission?: { amount: number; currency: string } | null;
    config?: ProfitConfig;
  },
): OrderProfit {
  const cfg = opts.config || DEFAULT_PROFIT_CONFIG;
  const caveats: string[] = [];
  const note = order.note || '';
  const usdMatch = note.match(/PayPal 已付款 \$([0-9]+(?:\.[0-9]+)?) USD/);
  const currency: 'USD' | 'CNY' =
    order.currency === 'USD' || order.currency === 'CNY'
      ? order.currency
      : usdMatch ? 'USD' : 'CNY';
  const sym = currency === 'USD' ? '$' : '¥';
  const toOrderCurrency = (cny: number) => (currency === 'USD' ? cny / cfg.fxUsdCny : cny);

  // ---- 收入：优先下单快照 revenue_amount，其次 PayPal 实付解析，最后订单总额 ----
  let revenue: number;
  if (order.revenueAmount != null && order.revenueAmount > 0) {
    revenue = order.revenueAmount;
  } else if (currency === 'USD' && usdMatch) {
    revenue = Number(usdMatch[1]);
    caveats.push('实收按备注解析的 PayPal 付款额（含运费）');
  } else if (currency === 'USD') {
    revenue = toOrderCurrency(order.totalPrice);
    caveats.push(`无 PayPal 实付记录，收入按订单人民币额 ÷ 暂定汇率 ${cfg.fxUsdCny} 估算`);
  } else {
    revenue = order.totalPrice;
    if (order.shippingFee != null) revenue += 0; // totalPrice 已含优惠后商品额，运费单列见下
    caveats.push('收入为订单商品实付额；线下运费如另收未计入');
  }
  const couponDiscount = Number(order.couponDiscount || 0);
  if (couponDiscount > 0) {
    caveats.push(`已用优惠券 ${order.couponCode || ''} 抵扣 ${sym}${couponDiscount.toFixed(2)}（实收已扣除，不重复扣减）`);
  }

  const lines: ProfitLine[] = [];

  // ---- 商品成本：cost_per_liter × 规格 ml × 件数 ----
  let costCny = 0;
  const missing: string[] = [];
  for (const item of order.items || []) {
    const ml = specMlOf(item.price);
    const perLiter = opts.costPerLiterByCode.get(item.code);
    if (ml == null || perLiter == null || !(perLiter > 0)) {
      missing.push(item.code);
      continue;
    }
    costCny += (perLiter / 1000) * ml * item.qty;
  }
  const costComplete = missing.length === 0;
  if (!costComplete) {
    caveats.push(`缺成本/规格：${[...new Set(missing)].join('、')} 未计入成本，利润偏高仅供参考`);
  }
  if (currency === 'USD' && costCny > 0) {
    caveats.push(`商品成本为人民币成本 ÷ 暂定汇率 ${cfg.fxUsdCny} 折算`);
  }
  lines.push({ label: '商品成本', amount: toOrderCurrency(costCny), note: costComplete ? undefined : '不完整' });

  // ---- 运费成本：暂定估算（实际承运商账单未对接） ----
  const shipCost = currency === 'USD' ? cfg.shipCostUsd : cfg.shipCostCny;
  const shipCharged = order.shippingFee;
  lines.push({
    label: '运费成本（估算）', amount: shipCost,
    note: shipCharged != null ? `向买家收 ${sym}${shipCharged.toFixed(2)}` : '暂定估算',
  });
  caveats.push(`运费成本按暂定 ${sym}${shipCost}/单估算，承运商实际账单未对接`);

  // ---- 支付费：PayPal 估算；线下支付为 0 ----
  const isPayPal = currency === 'USD' || note.includes('PayPal');
  if (isPayPal) {
    const fee = revenue * cfg.paypalFeeRate + cfg.paypalFeeFixedUsd;
    lines.push({ label: 'PayPal 费（估算）', amount: fee, note: `${(cfg.paypalFeeRate * 100).toFixed(1)}% + $${cfg.paypalFeeFixedUsd}` });
    caveats.push('PayPal 费为暂定费率估算，实际以 PayPal 对账为准');
  }

  // ---- 佣金：台账实数；币种不一致时按暂定汇率折算并明示 ----
  if (opts.commission && opts.commission.amount > 0) {
    let amt = opts.commission.amount;
    if (opts.commission.currency !== currency) {
      amt = opts.commission.currency === 'CNY' ? toOrderCurrency(amt) : amt * cfg.fxUsdCny;
      caveats.push(`佣金台账为 ${opts.commission.currency}，按暂定汇率 ${cfg.fxUsdCny} 折算`);
    }
    lines.push({ label: '联盟佣金', amount: amt });
  } else if (order.channel === 'affiliate') {
    caveats.push('联盟单但佣金台账暂无记录（未落账/已作废），未扣佣金');
  }

  // ---- 退款：后台登记实数 ----
  const refund = Number(order.refundAmount || 0);
  if (refund > 0) lines.push({ label: '退款', amount: refund });

  if (order.status === 'cancelled') caveats.push('订单已取消，利润仅作对账参考');
  if (note.includes('到货提醒') || order.paymentMethod === 'waitlist') {
    caveats.push('到货提醒单未收款，收入/利润不代表实际成交');
  }

  const profit = revenue - lines.reduce((a, l) => a + l.amount, 0);
  return {
    currency, revenue, lines, profit,
    marginRate: revenue > 0 ? profit / revenue : null,
    caveats, costComplete,
  };
}

/** 订单商品原价合计（CNY，未优惠），供汇总核对 */
export const orderGoodsCny = (o: Order) =>
  (o.items || []).reduce((a, i) => a + parseCnyPrice(i.price) * i.qty, 0);

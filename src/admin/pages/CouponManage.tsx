import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../components/Toast';
import { EmptyState } from '../components/EmptyState';
import { SkTable } from '../components/Skeleton';
import { computeOrderProfit, DEFAULT_PROFIT_CONFIG, ProfitConfig } from '../../lib/orderProfit';
import type { Order, OrderStatus } from '../../types';

/**
 * 优惠券 + 单单利润后台（2026-12-29）：
 * 券管理（满减/折扣/免邮、币种限定、有效期、用量/每人限次）+ 核销记录 +
 * 利润汇总（分币种不混加，估算口径明示）+ 利润估算配置（暂定可改）。
 * 防叠加：一单限一张、不可与批发价叠加、可与推广码同用（佣金按优惠后实付）。
 */
interface Coupon {
  id: string; code: string; name: string; kind: string; currency: string;
  value: number; min_amount: number; max_discount: number | null;
  starts_at: string | null; ends_at: string | null;
  usage_limit: number | null; per_user_limit: number; used_count: number;
  status: string; note: string | null; created_at: string;
}
interface Redemption {
  id: string; coupon_code: string; order_id: string; buyer_contact: string | null;
  currency: string; discount_amount: number; shipping_saved: number;
  status: string; note: string | null; created_at: string;
}

const KIND_LABEL: Record<string, string> = {
  amount_off: '满减', percent_off: '折扣', free_shipping: '免邮',
};
const inputCls = 'px-3 py-2 rounded-lg border border-line bg-paper text-sm min-h-[44px] w-full';
const btnCls = 'px-4 min-h-[44px] rounded-lg bg-ink text-[#d2c4ad] text-sm font-semibold disabled:opacity-40';
const sym = (c: string) => (c === 'USD' ? '$' : '¥');

export default function CouponManage() {
  const { success, error } = useToast();
  const [tab, setTab] = useState<'coupons' | 'redemptions' | 'profit'>('coupons');
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [costByCode, setCostByCode] = useState<Map<string, number>>(new Map());
  const [commissionByOrder, setCommissionByOrder] = useState<Map<string, { amount: number; currency: string }>>(new Map());
  const [cfg, setCfg] = useState<ProfitConfig>(DEFAULT_PROFIT_CONFIG);
  const [form, setForm] = useState({
    code: '', name: '', kind: 'amount_off', currency: 'USD', value: '5',
    minAmount: '0', maxDiscount: '', startsAt: '', endsAt: '',
    usageLimit: '', perUserLimit: '1',
  });

  const load = async () => {
    setLoading(true);
    const [c, r, o, prod, costs, comm, pcfg] = await Promise.all([
      supabase.from('coupons').select('*').order('created_at', { ascending: false }),
      supabase.from('coupon_redemptions').select('*').order('created_at', { ascending: false }).limit(500),
      supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(500),
      supabase.from('products').select('id,code').limit(1000),
      supabase.rpc('admin_product_costs'),
      supabase.from('commissions').select('order_id,amount,currency,status').limit(1000),
      supabase.from('order_profit_config').select('*').eq('id', 1).maybeSingle(),
    ]);
    const err = c.error || r.error;
    setDbError(err ? `优惠券表未就绪（migration 20261229040000 未执行？）：${err.message}` : null);
    setCoupons((c.data || []) as Coupon[]);
    setRedemptions((r.data || []) as Redemption[]);
    setOrders(((o.data || []) as any[]).map((x) => ({
      id: x.id, items: Array.isArray(x.items) ? x.items : [],
      totalPrice: Number(x.total_price || 0), wechatId: x.wechat_id || '',
      status: (x.status || 'pending') as OrderStatus, note: x.note || undefined,
      currency: x.currency || undefined, channel: x.channel || undefined,
      couponCode: x.coupon_code || undefined, couponDiscount: Number(x.coupon_discount || 0),
      shippingFee: x.shipping_fee != null ? Number(x.shipping_fee) : undefined,
      revenueAmount: x.revenue_amount != null ? Number(x.revenue_amount) : undefined,
      refundAmount: Number(x.refund_amount || 0),
      createdAt: x.created_at || new Date().toISOString(),
    })));
    const codeById = new Map(((prod.data || []) as any[]).map((p) => [p.id, p.code]));
    const cm = new Map<string, number>();
    if (Array.isArray(costs.data)) {
      (costs.data as any[]).forEach((x) => {
        const code = codeById.get(x.id);
        if (code && Number(x.cost_per_liter) > 0) cm.set(code, Number(x.cost_per_liter));
      });
    }
    setCostByCode(cm);
    const km = new Map<string, { amount: number; currency: string }>();
    ((comm.data || []) as any[]).forEach((x) => {
      if (x.status !== 'void') km.set(x.order_id, { amount: Number(x.amount || 0), currency: x.currency || 'CNY' });
    });
    setCommissionByOrder(km);
    if (pcfg.data) {
      const d = pcfg.data as any;
      setCfg({
        paypalFeeRate: Number(d.paypal_fee_rate), paypalFeeFixedUsd: Number(d.paypal_fee_fixed_usd),
        fxUsdCny: Number(d.fx_usd_cny), shipCostUsd: Number(d.ship_cost_usd), shipCostCny: Number(d.ship_cost_cny),
      });
    }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const addCoupon = async () => {
    if (!form.code.trim() || !form.name.trim()) return;
    const { error: err } = await supabase.from('coupons').insert({
      code: form.code.trim().toUpperCase(), name: form.name.trim(),
      kind: form.kind, currency: form.currency,
      value: form.kind === 'free_shipping' ? 0 : Number(form.value || 0),
      min_amount: Number(form.minAmount || 0),
      max_discount: form.maxDiscount ? Number(form.maxDiscount) : null,
      starts_at: form.startsAt ? new Date(form.startsAt).toISOString() : null,
      ends_at: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      usage_limit: form.usageLimit ? Number(form.usageLimit) : null,
      per_user_limit: Number(form.perUserLimit || 1),
    });
    if (err) { error(`建券失败：${err.message}`); return; }
    success('优惠券已创建');
    setForm({ ...form, code: '', name: '' });
    load();
  };

  const toggleCoupon = async (c: Coupon) => {
    const { error: err } = await supabase.from('coupons')
      .update({ status: c.status === 'active' ? 'paused' : 'active', updated_at: new Date().toISOString() })
      .eq('id', c.id);
    if (err) { error(`操作失败：${err.message}`); return; }
    load();
  };

  const saveCfg = async () => {
    const { error: err } = await supabase.from('order_profit_config').upsert({
      id: 1, paypal_fee_rate: cfg.paypalFeeRate, paypal_fee_fixed_usd: cfg.paypalFeeFixedUsd,
      fx_usd_cny: cfg.fxUsdCny, ship_cost_usd: cfg.shipCostUsd, ship_cost_cny: cfg.shipCostCny,
      updated_at: new Date().toISOString(),
    });
    if (err) { error(`保存失败（migration 未执行？）：${err.message}`); return; }
    success('利润估算配置已保存');
  };

  const profits = useMemo(() => orders
    .filter((o) => o.status !== 'cancelled' && o.paymentMethod !== 'waitlist'
      && !(o.note || '').includes('到货提醒'))
    .map((o) => ({ order: o, profit: computeOrderProfit(o, {
      costPerLiterByCode: costByCode,
      commission: commissionByOrder.get(o.id) || null, config: cfg,
    }) })), [orders, costByCode, commissionByOrder, cfg]);

  const summary = useMemo(() => {
    const by: Record<string, { count: number; revenue: number; profit: number; incomplete: number }> = {};
    profits.forEach(({ profit }) => {
      const b = by[profit.currency] || { count: 0, revenue: 0, profit: 0, incomplete: 0 };
      b.count += 1; b.revenue += profit.revenue; b.profit += profit.profit;
      if (!profit.costComplete) b.incomplete += 1;
      by[profit.currency] = b;
    });
    return by;
  }, [profits]);

  if (loading) return <SkTable cols={6} rows={5} />;
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold">优惠券 / 单单利润</h2>
        <p className="text-xs text-muted mt-1">
          规则：一单限用一张券；不可与批发价叠加；可与推广码同用（佣金按优惠后实付）。
          USD 券只用于美国市场、CNY 券只用于中国市场。利润为估算口径（运费/PayPal 费/汇率暂定可改），分币种不混加。
        </p>
      </div>
      {dbError && <div className="rounded-card border border-warn/40 bg-warn/10 p-3 text-sm">{dbError}</div>}
      <div className="flex gap-2 flex-wrap">
        {([['coupons', '优惠券'], ['redemptions', '核销记录'], ['profit', '利润汇总']] as const).map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 min-h-[44px] rounded-full text-sm font-semibold ${tab === k ? 'bg-ink text-[#d2c4ad]' : 'bg-paper border border-line'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'coupons' && (
        <>
          <div className="bg-paper rounded-card border border-line p-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="text-xs text-muted">券码<input className={inputCls} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="WELCOME5" /></label>
            <label className="text-xs text-muted">名称<input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="新客满减" /></label>
            <label className="text-xs text-muted">类型
              <select className={inputCls} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                <option value="amount_off">满减</option><option value="percent_off">折扣</option><option value="free_shipping">免邮</option>
              </select></label>
            <label className="text-xs text-muted">币种限定
              <select className={inputCls} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                <option value="USD">USD（美国）</option><option value="CNY">CNY（中国）</option>
              </select></label>
            <label className="text-xs text-muted">{form.kind === 'percent_off' ? '折扣百分比（10=9折）' : '减免额'}
              <input className={inputCls} type="number" disabled={form.kind === 'free_shipping'} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} /></label>
            <label className="text-xs text-muted">使用门槛（商品额）<input className={inputCls} type="number" value={form.minAmount} onChange={(e) => setForm({ ...form, minAmount: e.target.value })} /></label>
            <label className="text-xs text-muted">折扣封顶（可选）<input className={inputCls} type="number" value={form.maxDiscount} onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })} /></label>
            <label className="text-xs text-muted">总用量上限（空=不限）<input className={inputCls} type="number" value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value })} /></label>
            <label className="text-xs text-muted">每人限次<input className={inputCls} type="number" value={form.perUserLimit} onChange={(e) => setForm({ ...form, perUserLimit: e.target.value })} /></label>
            <label className="text-xs text-muted">开始时间<input className={inputCls} type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></label>
            <label className="text-xs text-muted">结束时间<input className={inputCls} type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} /></label>
            <div className="flex items-end"><button className={btnCls} onClick={addCoupon} disabled={!form.code.trim() || !form.name.trim()}>创建优惠券</button></div>
          </div>
          {coupons.length === 0 ? <EmptyState title="暂无优惠券" hint="在上方创建第一张券，结账页即可使用" /> : (
            <div className="bg-paper rounded-card border border-line overflow-x-auto">
              <table className="w-full text-sm min-w-[720px]">
                <thead><tr className="text-left text-xs text-muted border-b border-line">
                  <th className="p-3">券码</th><th className="p-3">名称</th><th className="p-3">类型</th>
                  <th className="p-3">面值</th><th className="p-3">门槛</th><th className="p-3">有效期</th>
                  <th className="p-3">已用/上限</th><th className="p-3">每人</th><th className="p-3">状态</th><th className="p-3" />
                </tr></thead>
                <tbody>{coupons.map((c) => (
                  <tr key={c.id} className="border-b border-line/60">
                    <td className="p-3 font-mono font-semibold">{c.code}</td>
                    <td className="p-3">{c.name}</td>
                    <td className="p-3">{KIND_LABEL[c.kind] || c.kind} · {c.currency}</td>
                    <td className="p-3 tabular-nums">{c.kind === 'free_shipping' ? '免运费'
                      : c.kind === 'percent_off' ? `${100 - Number(c.value)} 折${c.max_discount ? `（封顶 ${sym(c.currency)}${c.max_discount}）` : ''}`
                      : `${sym(c.currency)}${Number(c.value)}`}</td>
                    <td className="p-3 tabular-nums">{sym(c.currency)}{Number(c.min_amount)}</td>
                    <td className="p-3 text-xs">{c.starts_at ? new Date(c.starts_at).toLocaleDateString('zh-CN') : '即刻'}
                      {' ~ '}{c.ends_at ? new Date(c.ends_at).toLocaleDateString('zh-CN') : '长期'}</td>
                    <td className="p-3 tabular-nums">{c.used_count}/{c.usage_limit ?? '不限'}</td>
                    <td className="p-3 tabular-nums">{c.per_user_limit} 次</td>
                    <td className="p-3">{c.status === 'active' ? '启用' : '停用'}</td>
                    <td className="p-3"><button className="text-xs underline min-h-[44px] px-2" onClick={() => toggleCoupon(c)}>
                      {c.status === 'active' ? '停用' : '启用'}</button></td>
                  </tr>))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tab === 'redemptions' && (
        redemptions.length === 0 ? <EmptyState title="暂无核销记录" hint="买家用券下单后自动落账" /> : (
          <div className="bg-paper rounded-card border border-line overflow-x-auto">
            <table className="w-full text-sm min-w-[720px]">
              <thead><tr className="text-left text-xs text-muted border-b border-line">
                <th className="p-3">时间</th><th className="p-3">券码</th><th className="p-3">订单</th>
                <th className="p-3">买家</th><th className="p-3">抵扣</th><th className="p-3">免邮省</th><th className="p-3">状态</th>
              </tr></thead>
              <tbody>{redemptions.map((r) => (
                <tr key={r.id} className="border-b border-line/60">
                  <td className="p-3 text-xs">{new Date(r.created_at).toLocaleString('zh-CN')}</td>
                  <td className="p-3 font-mono">{r.coupon_code}</td>
                  <td className="p-3 font-mono text-xs">{r.order_id}</td>
                  <td className="p-3 text-xs break-all">{r.buyer_contact || '—'}</td>
                  <td className="p-3 tabular-nums">{sym(r.currency)}{Number(r.discount_amount).toFixed(2)}</td>
                  <td className="p-3 tabular-nums">{sym(r.currency)}{Number(r.shipping_saved).toFixed(2)}</td>
                  <td className="p-3">{r.status === 'applied' ? '已核销' : r.status === 'over_limit' ? '超限待复核' : '已作废'}
                    {r.note && <span className="block text-[11px] text-muted">{r.note}</span>}</td>
                </tr>))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'profit' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Object.entries(summary).map(([cur, b]) => (
              <div key={cur} className="bg-paper rounded-card border border-line p-4">
                <p className="text-xs text-muted">{cur} 订单 {b.count} 单（不含取消/到货提醒）</p>
                <p className="mt-1 text-sm">收入 <b className="tabular-nums">{sym(cur)}{b.revenue.toFixed(2)}</b>
                  {' · '}估算利润 <b className={`tabular-nums ${b.profit >= 0 ? 'text-ok' : 'text-bad'}`}>{sym(cur)}{b.profit.toFixed(2)}</b>
                  {b.revenue > 0 && <span className="text-muted">（利润率 {(b.profit / b.revenue * 100).toFixed(1)}%）</span>}</p>
                {b.incomplete > 0 && <p className="text-[11px] text-warn mt-1">{b.incomplete} 单成本不完整（缺成本/规格），利润偏高仅供参考</p>}
              </div>
            ))}
            {Object.keys(summary).length === 0 && <EmptyState title="暂无可算利润的订单" />}
          </div>
          <div className="bg-paper rounded-card border border-line p-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
            <p className="col-span-full text-sm font-semibold">利润估算配置（暂定值，改后利润卡与汇总同步）</p>
            <label className="text-xs text-muted">PayPal 费率（如 0.044）<input className={inputCls} type="number" step="0.001" value={cfg.paypalFeeRate} onChange={(e) => setCfg({ ...cfg, paypalFeeRate: Number(e.target.value) })} /></label>
            <label className="text-xs text-muted">PayPal 固定费 $/单<input className={inputCls} type="number" step="0.01" value={cfg.paypalFeeFixedUsd} onChange={(e) => setCfg({ ...cfg, paypalFeeFixedUsd: Number(e.target.value) })} /></label>
            <label className="text-xs text-muted">成本折算汇率 USD/CNY<input className={inputCls} type="number" step="0.01" value={cfg.fxUsdCny} onChange={(e) => setCfg({ ...cfg, fxUsdCny: Number(e.target.value) })} /></label>
            <label className="text-xs text-muted">美国单运费成本 $（估算）<input className={inputCls} type="number" step="0.5" value={cfg.shipCostUsd} onChange={(e) => setCfg({ ...cfg, shipCostUsd: Number(e.target.value) })} /></label>
            <label className="text-xs text-muted">中国单运费成本 ¥（估算）<input className={inputCls} type="number" step="1" value={cfg.shipCostCny} onChange={(e) => setCfg({ ...cfg, shipCostCny: Number(e.target.value) })} /></label>
            <div className="flex items-end"><button className={btnCls} onClick={saveCfg}>保存配置</button></div>
          </div>
          <div className="bg-paper rounded-card border border-line overflow-x-auto">
            <table className="w-full text-sm min-w-[720px]">
              <thead><tr className="text-left text-xs text-muted border-b border-line">
                <th className="p-3">订单</th><th className="p-3">币种</th><th className="p-3">收入</th>
                <th className="p-3">扣减明细</th><th className="p-3">估算利润</th><th className="p-3">口径提示</th>
              </tr></thead>
              <tbody>{profits.slice(0, 100).map(({ order: o, profit: p }) => (
                <tr key={o.id} className="border-b border-line/60 align-top">
                  <td className="p-3 font-mono text-xs">{o.id}<span className="block text-muted">{new Date(o.createdAt).toLocaleDateString('zh-CN')}</span></td>
                  <td className="p-3">{p.currency}</td>
                  <td className="p-3 tabular-nums">{sym(p.currency)}{p.revenue.toFixed(2)}</td>
                  <td className="p-3 text-xs">{p.lines.map((l) => `${l.label} ${sym(p.currency)}${l.amount.toFixed(2)}`).join(' · ')}</td>
                  <td className={`p-3 tabular-nums font-bold ${p.profit >= 0 ? 'text-ok' : 'text-bad'}`}>{sym(p.currency)}{p.profit.toFixed(2)}</td>
                  <td className="p-3 text-[11px] text-muted">{p.caveats.join('；') || '—'}</td>
                </tr>))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

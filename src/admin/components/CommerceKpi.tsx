import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, BellRing, Users, DollarSign } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { adminTokens } from '../lib/adminTokens';

interface Kpi { orders: number; paid: number; revenueCny: number; paypalUsd: number; waitlist: number; members: number; loaded: boolean }

/**
 * 成交 KPI 条：区间订单/已付款/营收、到货提醒、会员数。
 * 币种口径（2026-12-25 UX-2 核查）：orders.total_price 恒为人民币
 * （CartContext 按 ¥ 价格串求和）；PayPal 实收美元写在 note
 * 「PayPal 已付款 $X USD」里。营收主数标 ¥（人民币口径），
 * PayPal 实收单独标 $，两币种不混加。
 */
export function parsePaypalUsd(note: unknown): number {
  const m = String(note || '').match(/PayPal 已付款 \$([0-9]+(?:\.[0-9]+)?) USD/);
  return m ? parseFloat(m[1]) || 0 : 0;
}

export function CommerceKpi({ refreshKey = 0, days = 30 }: { refreshKey?: number; days?: number }) {
  const [k, setK] = useState<Kpi>({ orders: 0, paid: 0, revenueCny: 0, paypalUsd: 0, waitlist: 0, members: 0, loaded: false });
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        const since = new Date(Date.now() - days * 864e5).toISOString();
        const [ord, mem] = await Promise.all([
          supabase.from('orders').select('status,total_price,note,created_at,currency').gte('created_at', since).limit(1000),
          supabase.from('members').select('id', { count: 'exact', head: true }),
        ]);
        if (ord.error || mem.error) { setFailed(true); setK((p) => ({ ...p, loaded: true })); return; }
        setFailed(false);
        const rows = ord.data || [];
        const paid = rows.filter((r: any) => r.status !== 'cancelled' && (['paid', 'prepared', 'shipped', 'delivered'].includes(r.status) || String(r.note || '').includes('PayPal 已付款')));
        setK({
          orders: rows.length,
          paid: paid.length,
          // 双市场分币汇总绝不混加：CNY 单（及无币种历史单）计人民币；USD 单只计 PayPal 实收美元
          revenueCny: paid.filter((r: any) => r.currency !== 'USD').reduce((s: number, r: any) => s + (Number(r.total_price) || 0), 0),
          paypalUsd: paid.reduce((s: number, r: any) => s + parsePaypalUsd(r.note), 0),
          waitlist: rows.filter((r: any) => String(r.note || '').startsWith('到货提醒') && r.status === 'pending').length,
          members: mem.count || 0,
          loaded: true,
        });
      } catch { setFailed(true); setK((p) => ({ ...p, loaded: true })); }
    })();
  }, [refreshKey, days]);
  const rangeLabel = days === 1 ? '今日' : `近${days}天`;
  const cards = [
    { label: `${rangeLabel}订单`, sub: `已付款 ${k.paid} 单`, value: failed ? '加载失败' : k.loaded ? k.orders : '…', icon: ShoppingCart, to: '/admin/orders' },
    { label: `${rangeLabel}营收（分币种，不混加）`, sub: `中国 ¥${k.revenueCny.toLocaleString()} CNY · 美国 $${k.paypalUsd.toFixed(2)} USD`, value: failed ? '—' : k.loaded ? `¥${k.revenueCny.toLocaleString()} / $${k.paypalUsd.toFixed(2)}` : '…', icon: DollarSign, to: '/admin/orders' },
    { label: `${rangeLabel}到货提醒`, sub: '待处理登记', value: failed ? '—' : k.loaded ? k.waitlist : '…', icon: BellRing, to: '/admin/orders' },
    { label: '会员总数', sub: '注册会员', value: failed ? '—' : k.loaded ? k.members : '…', icon: Users, to: '/admin/members' },
  ];
  return (
    <div>
      <p className="text-[11px] font-bold tracking-widest uppercase mb-2" style={{ color: adminTokens.muted }}>成交总览 · Commerce</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((c) => (
          <Link key={c.label} to={c.to} className="motion-card p-4 rounded-card bg-white hover:shadow-md transition-shadow" style={{ border: `1px solid ${adminTokens.border}` }}>
            <c.icon size={16} style={{ color: adminTokens.amber }} />
            <p className={`font-bold mt-2 tabular-nums ${failed ? 'text-sm' : 'text-2xl'}`} style={{ color: failed ? adminTokens.danger : adminTokens.inkText }}>{c.value}</p>
            <p className="text-[11px] mt-0.5" style={{ color: adminTokens.muted }}>{c.label}</p>
            <p className="text-[10px] mt-0.5 tabular-nums" style={{ color: adminTokens.muted }}>{c.sub}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, BellRing, Users, DollarSign } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface Kpi { orders: number; paid: number; revenueCny: number; waitlist: number; members: number; loaded: boolean }

/** 成交 KPI 条：近30天订单/已付款/营收、待处理到货提醒、会员数。管理员 RLS 下直读 orders/members。 */
export function CommerceKpi({ refreshKey = 0, days = 30 }: { refreshKey?: number; days?: number }) {
  const [k, setK] = useState<Kpi>({ orders: 0, paid: 0, revenueCny: 0, waitlist: 0, members: 0, loaded: false });
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        const since = new Date(Date.now() - days * 864e5).toISOString();
        const [ord, mem] = await Promise.all([
          supabase.from('orders').select('status,total_price,note,created_at').gte('created_at', since).limit(1000),
          supabase.from('members').select('id', { count: 'exact', head: true }),
        ]);
        if (ord.error || mem.error) { setFailed(true); setK((p) => ({ ...p, loaded: true })); return; }
        setFailed(false);
        const rows = ord.data || [];
        const paid = rows.filter((r: any) => r.status !== 'cancelled' && (['paid', 'prepared', 'shipped', 'delivered'].includes(r.status) || String(r.note || '').includes('PayPal 已付款')));
        setK({
          orders: rows.length,
          paid: paid.length,
          revenueCny: paid.reduce((s: number, r: any) => s + (Number(r.total_price) || 0), 0),
          waitlist: rows.filter((r: any) => String(r.note || '').startsWith('到货提醒') && r.status === 'pending').length,
          members: mem.count || 0,
          loaded: true,
        });
      } catch { setFailed(true); setK((p) => ({ ...p, loaded: true })); }
    })();
  }, [refreshKey, days]);
  const rangeLabel = days === 1 ? '今日' : `近${days}天`;
  const cards = [
    { label: `${rangeLabel}订单`, value: failed ? '加载失败' : k.loaded ? k.orders : '…', icon: ShoppingCart, to: '/admin/orders', accent: '#D75437' },
    { label: '已付款订单', value: failed ? '—' : k.loaded ? k.paid : '…', icon: DollarSign, to: '/admin/orders', accent: '#059669' },
    { label: `${rangeLabel}营收 ¥`, value: failed ? '—' : k.loaded ? k.revenueCny.toLocaleString() : '…', icon: DollarSign, to: '/admin/orders', accent: '#D4AF37' },
    { label: `${rangeLabel}到货提醒`, value: failed ? '—' : k.loaded ? k.waitlist : '…', icon: BellRing, to: '/admin/orders', accent: '#F59E0B' },
    { label: '会员总数', value: failed ? '—' : k.loaded ? k.members : '…', icon: Users, to: '/admin/members', accent: '#1C39BB' },
  ];
  return (
    <div>
      <p className="text-[11px] font-bold tracking-widest text-[#5C725C] uppercase mb-2">成交总览 · Commerce</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {cards.map((c) => (
          <Link key={c.label} to={c.to} className="p-4 rounded-2xl bg-[#1A2E1A] text-white hover:shadow-lg transition-all">
            <c.icon size={16} style={{ color: c.accent }} />
            <p className={`font-bold mt-2 ${failed ? "text-sm text-red-300" : "text-2xl"}`}>{c.value}</p>
            <p className="text-[11px] text-white/60 mt-0.5">{c.label}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, BellRing } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { Product } from '../../lib/database.types';
import { hasSellableStock } from '../lib/productAttention';
import { adminTokens } from '../lib/adminTokens';

/**
 * 轻量成交分析（Phase 3）：基于现有 orders 数据，无需埋点。
 * 左：热销排行（已付款类订单按件数）；右：到货提醒排行（补货优先级）。
 */
interface RankRow {
  code: string;
  name: string;
  qty: number;
  orders: number;
}

const PAID_STATUSES = ['paid', 'prepared', 'shipped', 'delivered'];

function rank(orders: any[], filter: (o: any) => boolean, limit = 8): RankRow[] {
  const map = new Map<string, RankRow>();
  orders.filter(filter).forEach((o) => {
    (Array.isArray(o.items) ? o.items : []).forEach((i: any) => {
      const code = i.code || i.cn || '—';
      const cur = map.get(code) || { code, name: i.cn || i.en || code, qty: 0, orders: 0 };
      cur.qty += Number(i.qty) || 0;
      cur.orders += 1;
      map.set(code, cur);
    });
  });
  return [...map.values()].sort((a, b) => b.qty - a.qty).slice(0, limit);
}

export function CommerceAnalytics({ refreshKey = 0, limit = 8, products, hotOnly = false }: { refreshKey?: number; limit?: number; products?: Product[]; hotOnly?: boolean }) {
  const [hot, setHot] = useState<RankRow[]>([]);
  const [wait, setWait] = useState<RankRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { data, error } = await supabase
          .from('orders')
          .select('items,status,note,created_at')
          .gte('created_at', new Date(Date.now() - 30 * 864e5).toISOString())
          .order('created_at', { ascending: false })
          .limit(1000);
        if (error) { setFailed(true); }
        else if (data) {
          setFailed(false);
          setHot(rank(data, (o) => o.status !== 'cancelled' && (PAID_STATUSES.includes(o.status) || String(o.note || '').includes('PayPal 已付款')), limit));
          setWait(rank(data, (o) => String(o.note || '').startsWith('到货提醒') && o.status === 'pending'));
        }
      } catch { setFailed(true); }
      setLoaded(true);
    })();
  }, [refreshKey, limit]);

  const panel = (title: string, icon: React.ReactNode, rows: RankRow[], empty: string, accent: string) => (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/60 flex items-center gap-2">
        {icon}
        <span className="text-xs font-bold text-slate-600">{title}</span>
      </div>
      {!loaded ? (
        <p className="p-5 text-center text-xs text-slate-400">加载中…</p>
      ) : failed ? (
        <p className="p-5 text-center text-xs text-red-500">加载失败，请点上方「刷新数据」重试</p>
      ) : rows.length === 0 ? (
        <p className="p-5 text-center text-xs text-slate-400">{empty}</p>
      ) : (
        <div className="divide-y divide-slate-50">
          {rows.map((r, idx) => (
            <div key={r.code} className="px-4 py-2 flex items-center gap-2.5">
              <span className="text-[11px] font-mono font-bold w-5 text-center" style={{ color: accent }}>{idx + 1}</span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-[#2D2D2A] truncate">{r.name}</p>
                <p className="text-[10px] text-slate-400 font-mono">{r.code}</p>
              </div>
{(() => {
                const prod = products?.find((x) => x.code === r.code);
                if (!prod) return null;
                if (!hasSellableStock(prod)) return <span className="text-[10px] font-bold" style={{ color: adminTokens.danger }}>库存未录/为0</span>;
                const stockQty = Number(prod.stock_quantity ?? 0) > 0 ? Number(prod.stock_quantity) : Number(prod.remaining_ml ?? 0);
                const days = r.qty > 0 ? Math.floor(stockQty / (r.qty / 30)) : null;
                return days !== null ? <span className="text-[10px] tabular-nums" style={{ color: days < 7 ? adminTokens.danger : adminTokens.muted }}>约可售 {days} 天</span> : null;
              })()}
              <span className="text-xs font-bold text-slate-600 tabular-nums">{r.qty} 件</span>
              <span className="text-[10px] text-slate-400 tabular-nums">{r.orders} 单</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div>
      <p className="text-[11px] font-bold tracking-widest text-[#5C725C] uppercase mb-2">
        成交分析 · Analytics
        <Link to="/admin/stock" className="ml-2 normal-case tracking-normal text-[#D75437] font-semibold">去库存开关补货 →</Link>
      </p>
      <div className={`grid grid-cols-1 ${hotOnly ? '' : 'lg:grid-cols-2'} gap-3`}>
        {panel(hotOnly ? '热销 Top5（近30天已付款）' : '热销排行（已付款）', <Flame size={14} className="text-[#D75437]" />, hot, '暂无已付款订单——成交后自动排行', '#D75437')}
        {!hotOnly && panel('到货提醒排行（补货优先级）', <BellRing size={14} className="text-amber-500" />, wait, '暂无到货提醒登记', '#F59E0B')}
      </div>
    </div>
  );
}

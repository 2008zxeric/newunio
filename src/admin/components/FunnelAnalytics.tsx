import React, { useEffect, useMemo, useState } from 'react';
import { Filter } from 'lucide-react';
import { supabase } from '../../lib/supabase';

/**
 * 转化漏斗（batch 3, 2026-12-17）：analytics_events 近 30 天聚合。
 * 埋点无 PII（事件/产品/金额/随机 session）；本组件管理员 RLS 读取。
 * 流量尚小，前端聚合上限 10000 条；量大后再改服务端聚合。
 */
interface Ev {
  event: string;
  product_code: string | null;
  session_id: string | null;
  value_usd: number | null;
  created_at: string;
}

const STEPS: { key: string; label: string; color: string }[] = [
  { key: 'product_view', label: '看产品', color: '#5C725C' },
  { key: 'add_to_cart', label: '加购物车', color: '#8C7E6A' },
  { key: 'checkout_start', label: '进结算', color: '#D2A24C' },
  { key: 'order_paid', label: '已付款', color: '#D75437' },
];

export function FunnelAnalytics({ refreshKey = 0 }: { refreshKey?: number }) {
  const [events, setEvents] = useState<Ev[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [days, setDays] = useState<7 | 30>(30);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const since = new Date(Date.now() - days * 86400000).toISOString();
        const { data, error } = await supabase
          .from('analytics_events')
          .select('event,product_code,session_id,value_usd,created_at')
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(10000);
        if (error) { setFailed(true); setEvents([]); }
        else if (data) { setFailed(false); setEvents(data as Ev[]); }
      } catch { setFailed(true); setEvents([]); }
      setLoaded(true);
    })();
  }, [days, refreshKey]);

  const { counts, sessions, paidUsd, waitlist, topViewed, topAdded } = useMemo(() => {
    const counts: Record<string, number> = {};
    const sess = new Set<string>();
    let paidUsd = 0;
    const viewed = new Map<string, number>();
    const added = new Map<string, number>();
    events.forEach((e) => {
      counts[e.event] = (counts[e.event] || 0) + 1;
      if (e.session_id) sess.add(e.session_id);
      if (e.event === 'order_paid') paidUsd += Number(e.value_usd) || 0;
      if (e.product_code && e.event === 'product_view')
        viewed.set(e.product_code, (viewed.get(e.product_code) || 0) + 1);
      if (e.product_code && e.event === 'add_to_cart')
        added.set(e.product_code, (added.get(e.product_code) || 0) + 1);
    });
    const top = (m: Map<string, number>) =>
      [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    return {
      counts,
      sessions: sess.size,
      paidUsd,
      waitlist: counts['waitlist_submit'] || 0,
      topViewed: top(viewed),
      topAdded: top(added),
    };
  }, [events]);

  const max = Math.max(1, ...STEPS.map((s) => counts[s.key] || 0));
  const pct = (n: number, d: number) => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : '—');

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <p className="text-[11px] font-bold tracking-widest text-[#5C725C] uppercase flex items-center gap-1.5">
          <Filter size={13} /> 转化漏斗 · Funnel（近 {days} 天）
        </p>
        <div className="ml-auto flex gap-1">
          {([7, 30] as const).map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold border transition-colors ${
                days === d
                  ? 'bg-[#2c2a26] text-white border-[#2c2a26]'
                  : 'bg-white text-slate-500 border-slate-200 hover:border-[#d2c4ad]'
              }`}
            >
              {d} 天
            </button>
          ))}
        </div>
      </div>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
        {!loaded ? (
          <p className="py-5 text-center text-xs text-slate-400">加载中…</p>
        ) : failed ? (
          <p className="py-5 text-center text-xs text-red-500">漏斗数据加载失败，请点上方「刷新数据」重试</p>
        ) : events.length === 0 ? (
          <p className="py-5 text-center text-xs text-slate-400">
            暂无埋点数据——客人浏览产品后自动开始统计（无个人信息）
          </p>
        ) : (
          <>
            <div className="space-y-2.5">
              {STEPS.map((s, idx) => {
                const n = counts[s.key] || 0;
                const prev = idx > 0 ? counts[STEPS[idx - 1].key] || 0 : 0;
                return (
                  <div key={s.key} className="flex items-center gap-3">
                    <span className="w-16 shrink-0 text-xs font-bold text-slate-600">{s.label}</span>
                    <div className="flex-1 h-7 rounded-lg bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-lg transition-all"
                        style={{ width: `${n === 0 ? 0 : Math.max(2, (n / max) * 100)}%`, backgroundColor: s.color }}
                      />
                    </div>
                    <span className="w-14 shrink-0 text-right text-sm font-bold text-[#2D2D2A]">{n}</span>
                    <span className="w-20 shrink-0 text-right text-[11px] text-slate-400">
                      {idx === 0 ? '—' : `上一步 ${pct(n, prev)}`}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
              <span>访客会话 <b className="text-[#2D2D2A]">{sessions}</b></span>
              <span>看→付转化 <b className="text-[#D75437]">{pct(counts['order_paid'] || 0, counts['product_view'] || 0)}</b></span>
              <span>埋点付款额 <b className="text-[#2D2D2A]">${paidUsd.toFixed(2)}</b></span>
              <span>到货提醒 <b className="text-amber-600">{waitlist}</b></span>
            </div>
            {(topViewed.length > 0 || topAdded.length > 0) && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { title: '最常被看', rows: topViewed },
                  { title: '最常加购', rows: topAdded },
                ].map((col) => (
                  <div key={col.title} className="rounded-xl bg-slate-50 px-3 py-2.5">
                    <p className="text-[11px] font-bold text-slate-500 mb-1.5">{col.title}</p>
                    {col.rows.length === 0 ? (
                      <p className="text-xs text-slate-400">暂无</p>
                    ) : (
                      col.rows.map(([code, n]) => (
                        <p key={code} className="flex justify-between text-xs py-0.5">
                          <span className="font-mono text-slate-600 truncate">{code}</span>
                          <b className="text-[#2D2D2A]">{n}</b>
                        </p>
                      ))
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

import React, { useMemo } from 'react';
import { adminTokens } from '../lib/adminTokens';

export interface TrendPoint { date: string; revenueCny: number; orders: number }

/**
 * 近 30 天销售额趋势（UX-2 第三层）：纯 SVG 折线，零依赖。
 * 口径：已付款订单 total_price（人民币）按日聚合；无数据日断点不补零造假，
 * 只有单日数据时显示点与说明，不画假趋势。
 */
export function SalesTrend({ points, loaded, failed }: { points: TrendPoint[]; loaded: boolean; failed?: boolean }) {
  const { path, dots, max, total } = useMemo(() => {
    const maxV = Math.max(1, ...points.map((p) => p.revenueCny));
    const W = 560, H = 140, PAD = 8;
    const x = (i: number) => PAD + (points.length <= 1 ? W / 2 - PAD : (i / (points.length - 1)) * (W - PAD * 2));
    const y = (v: number) => H - PAD - (v / maxV) * (H - PAD * 2);
    // 连续有数据段连线，断点处抬笔（M），不跨空日造线
    let d = '';
    let pen = false;
    const ds: { cx: number; cy: number; p: TrendPoint }[] = [];
    points.forEach((p, i) => {
      if (p.orders > 0) {
        d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.revenueCny).toFixed(1)} `;
        pen = true;
        ds.push({ cx: x(i), cy: y(p.revenueCny), p });
      } else {
        pen = false;
      }
    });
    return { path: d.trim(), dots: ds, max: maxV, total: points.reduce((s, p) => s + p.revenueCny, 0) };
  }, [points]);

  return (
    <div className="bg-white rounded-card p-4 h-full" style={{ border: `1px solid ${adminTokens.border}` }}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-bold" style={{ color: adminTokens.inkText }}>近30天销售额趋势</p>
        <p className="text-[10px] tabular-nums" style={{ color: adminTokens.muted }}>
          人民币口径 · 合计 ¥{total.toLocaleString()}
        </p>
      </div>
      {!loaded ? (
        <div className="h-[140px] mt-3 rounded-lg animate-pulse" style={{ backgroundColor: adminTokens.cream }} aria-label="趋势加载中" />
      ) : failed ? (
        <p className="h-[140px] flex items-center justify-center text-xs" style={{ color: adminTokens.danger }}>趋势加载失败，点「刷新数据」重试</p>
      ) : dots.length === 0 ? (
        <p className="h-[140px] flex items-center justify-center text-xs text-center px-4" style={{ color: adminTokens.muted }}>
          近30天暂无已付款订单——成交后自动出趋势
        </p>
      ) : (
        <>
          <svg viewBox="0 0 560 140" className="w-full h-[140px] mt-2" role="img" aria-label={`近30天销售额趋势，最高单日 ¥${max.toLocaleString()}`}>
            <line x1="8" y1="132" x2="552" y2="132" stroke={adminTokens.border} strokeWidth="1" />
            {path && <path d={path} fill="none" stroke={adminTokens.inkText} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
            {dots.map(({ cx, cy, p }) => (
              <circle key={p.date} cx={cx} cy={cy} r="3" fill={adminTokens.amber}>
                <title>{p.date}：¥{p.revenueCny.toLocaleString()} · {p.orders} 单</title>
              </circle>
            ))}
          </svg>
          <div className="flex justify-between text-[10px] tabular-nums" style={{ color: adminTokens.muted }}>
            <span>{points[0]?.date.slice(5)}</span>
            <span>最高单日 ¥{max.toLocaleString()}</span>
            <span>{points[points.length - 1]?.date.slice(5)}</span>
          </div>
        </>
      )}
    </div>
  );
}

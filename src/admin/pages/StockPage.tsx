import React, { useEffect, useMemo, useState } from 'react';
import { Search, Save, PackageCheck, PackageX } from 'lucide-react';
import { ALL_PRODUCTS } from '../../data/catalogData';
import { CURATED_PRODUCTS, getStock } from '../../data/commerce';
import { loadStockOverridesStrict, saveStockOverrides, StockOverrides } from '../../data/stockConfig';
import { useToast } from '../components/Toast';

/**
 * 库存开关（Phase 2）：后台一键售罄/补货，不再改代码推送。
 * 覆盖表存 site_config key='stock_overrides'，前台 getStock 优先读它。
 * 0 = 售罄（只接受到货提醒）；1 = 现货 1 件；>1 = 现货多件。
 * 未设置覆盖的产品沿用默认（目录默认 1 件，严选 coming-soon 为 0）。
 */
interface Row {
  code: string;
  cn: string;
  en: string;
  curated: boolean;
}

const ALL_ROWS: Row[] = [
  ...CURATED_PRODUCTS.map((p) => ({ code: p.code, cn: p.cn, en: p.en, curated: true })),
  ...ALL_PRODUCTS.map((p) => ({ code: p.code, cn: p.cn, en: p.en, curated: false })),
];

export default function StockPage() {
  const { success, error } = useToast();
  const [overrides, setOverrides] = useState<StockOverrides>({});
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = () => {
    setLoading(true); setLoadError(null);
    loadStockOverridesStrict()
      .then((map) => { setOverrides(map); setLoading(false); })
      .catch((e) => { setLoadError(e?.message || String(e)); setLoading(false); });
  };
  useEffect(load, []);

  const overriddenRows = useMemo(
    () => ALL_ROWS.filter((r) => r.code in overrides),
    [overrides]
  );

  const searchRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return ALL_ROWS.filter(
      (r) =>
        r.code.toLowerCase().includes(q) ||
        r.cn.includes(search.trim()) ||
        r.en.toLowerCase().includes(q)
    ).slice(0, 30);
  }, [search]);

  const setStock = async (code: string, value: number | null, label?: string) => {
    // 误触确认：售罄/恢复默认这类影响前台可售状态的操作先确认
    if ((value === 0 || value === null) && !window.confirm(
      value === 0
        ? `确认将「${label || code}」设为售罄？前台将只接受到货提醒。`
        : `确认将「${label || code}」恢复默认库存？`
    )) return;
    if (loading || loadError) { error('库存数据尚未成功加载，已禁止保存以免冲掉已有设置，请刷新重试'); return; }
    const next = { ...overrides };
    if (value === null) delete next[code];
    else next[code] = Math.max(0, Math.floor(value));
    setSaving(true);
    try {
      await saveStockOverrides(next);
      setOverrides(next);
      success(value === null ? `${code} 已恢复默认库存` : `${code} 库存已设为 ${next[code]} 件，前台即时生效`);
    } catch (e: any) {
      error('保存失败：' + (e?.message || e));
    }
    setSaving(false);
  };

  const renderRow = (r: Row) => {
    const has = r.code in overrides;
    const current = getStock(r.code);
    return (
      <div key={r.code} className="px-4 py-3 flex items-center gap-3 flex-wrap">
        <div className="flex-1 min-w-[160px]">
          <p className="text-sm font-bold text-[#2D2D2A] truncate">
            {r.cn}
            {r.curated && <span className="ml-1.5 text-[9px] px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded-full align-middle">严选</span>}
          </p>
          <p className="text-[11px] text-slate-400 font-mono">{r.code} · {r.en}</p>
        </div>
        <span className={`text-[11px] px-2 py-1 rounded-full font-semibold ${current > 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
          {current > 0 ? `现货 ${current} 件` : '售罄 · 到货提醒'}
          {has ? '（后台覆盖）' : '（默认）'}
        </span>
        <div className="flex items-center gap-1.5">
          <button disabled={saving || loading || !!loadError} onClick={() => setStock(r.code, 0, r.cn)} className="px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 text-xs font-semibold flex items-center gap-1 disabled:opacity-50">
            <PackageX size={13} /> 售罄
          </button>
          <button disabled={saving || loading || !!loadError} onClick={() => setStock(r.code, 1)} className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-1 disabled:opacity-50">
            <PackageCheck size={13} /> 现货1
          </button>
          <input
            value={draft[r.code] ?? ''}
            onChange={(e) => setDraft((d) => ({ ...d, [r.code]: e.target.value.replace(/[^\d]/g, '') }))}
            placeholder="件数"
            inputMode="numeric"
            className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 text-xs text-center focus:outline-none focus:ring-2 focus:ring-[#d2c4ad]/50"
          />
          <button
            disabled={saving || loading || !!loadError || draft[r.code] === undefined || draft[r.code] === ''}
            onClick={() => setStock(r.code, Number(draft[r.code]))}
            className="px-2.5 py-1.5 rounded-lg bg-[#2c2a26] text-[#d2c4ad] text-xs font-bold flex items-center gap-1 disabled:opacity-40"
          >
            <Save size={13} /> 设定
          </button>
          {has && (
            <button disabled={saving || loading || !!loadError} onClick={() => setStock(r.code, null, r.cn)} className="px-2 py-1.5 rounded-lg border border-slate-200 text-slate-500 text-xs disabled:opacity-50">
              恢复默认
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-serif text-xl font-bold text-[#1A2E1A]">库存开关</h2>
        <p className="text-xs text-slate-500 mt-1">
          售罄/补货后台一键生效，不再改代码。0 = 售罄只接受到货提醒；未设置覆盖的产品默认现货 1 件（严选筹备中为 0）。
          售出后请及时把该款设为 0，避免超卖。
        </p>
      </div>

      {loadError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 flex items-center justify-between gap-3">
          <span>库存数据加载失败：{loadError}。为避免冲掉已有设置，已禁止保存。</span>
          <button onClick={load} className="px-3 py-1.5 rounded-lg bg-white border border-red-200 font-bold shrink-0">重试</button>
        </div>
      )}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索产品 code / 中文名 / 英文名，设置库存…"
          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#d2c4ad]/50"
        />
      </div>

      {search.trim() && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/60 text-xs font-bold text-slate-600">搜索结果（{searchRows.length}）</div>
          {searchRows.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-400">无匹配产品</p>
          ) : (
            <div className="divide-y divide-slate-100">{searchRows.map(renderRow)}</div>
          )}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/60 text-xs font-bold text-slate-600">
          已设置覆盖（{overriddenRows.length}）
        </div>
        {loading ? (
          <p className="p-6 text-center text-sm text-slate-400">加载中…</p>
        ) : overriddenRows.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-400">暂无覆盖——全部产品沿用默认库存。用上方搜索设置售罄/多件现货。</p>
        ) : (
          <div className="divide-y divide-slate-100">{overriddenRows.map(renderRow)}</div>
        )}
      </div>
    </div>
  );
}

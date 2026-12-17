import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Plus, Save, Search, Trash2, AlertTriangle } from 'lucide-react';
import { ProductItem } from '../types';
import { CURATED_PRODUCTS } from '../data/commerce';
import { loadPicks, savePicks, MAX_PICKS, STATIC_PICKS, isCuratedCode } from '../data/picksConfig';
import { matchProductWithPinyin } from '../utils/pinyinSearch';

const SERIES_LABEL: Record<string, string> = {
  yuan: '元 · 单方',
  he: '合 · 复方',
  sheng: '生 · 纯露',
  jing: '香 · 空间',
};

const SITE_CONFIG_SQL = `create table if not exists public.site_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz default now()
);
alter table public.site_config enable row level security;
create policy "site_config anon read" on public.site_config
  for select to anon, authenticated using (true);
create policy "site_config anon write" on public.site_config
  for all to anon, authenticated using (true) with check (true);
-- Stage 2 RLS 收紧时：删 anon 写 policy，改为仅 admin 可写、anon 只读。`;

/**
 * 后台「本月严选」管理：目录产品（224 款）与 YX- 好物混排选品。
 * 保存 upsert 到 Supabase site_config(key='monthly_picks')，前台首页/频道/App 共用。
 */
export const PicksAdmin: React.FC<{ products: ProductItem[]; showToast: (msg: string) => void }> = ({ products, showToast }) => {
  const [month, setMonth] = useState(STATIC_PICKS.month);
  const [codes, setCodes] = useState<string[]>(STATIC_PICKS.codes);
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [loadedFromDb, setLoadedFromDb] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;
    loadPicks(true).then((cfg) => {
      if (!mounted) return;
      setMonth(cfg.month);
      setCodes(cfg.codes);
      setLoadedFromDb(cfg !== STATIC_PICKS);
    });
    return () => { mounted = false; };
  }, []);

  const nameOf = (code: string) => {
    if (isCuratedCode(code)) {
      const p = CURATED_PRODUCTS.find((x) => x.code === code);
      return p ? { cn: p.cn, en: p.en, series: '严选好物' } : { cn: code, en: '', series: '严选好物' };
    }
    const p = products.find((x) => x.code === code);
    return p
      ? { cn: p.cn, en: p.en, series: SERIES_LABEL[p.series] || p.series }
      : { cn: code, en: '', series: '目录产品' };
  };

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    const catalog = products
      .filter((p) => !q || matchProductWithPinyin(p, query) || p.code.toLowerCase().includes(q))
      .map((p) => ({ code: p.code, cn: p.cn, en: p.en, series: SERIES_LABEL[p.series] || p.series }));
    const curated = CURATED_PRODUCTS
      .filter((p) => !q || p.code.toLowerCase().includes(q) || p.cn.includes(query.trim()) || p.en.toLowerCase().includes(q))
      .map((p) => ({ code: p.code, cn: p.cn, en: p.en, series: '严选好物' }));
    return [...curated, ...catalog].slice(0, 60);
  }, [products, query]);

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= codes.length) return;
    const next = [...codes];
    [next[i], next[j]] = [next[j], next[i]];
    setCodes(next);
  };

  const add = (code: string) => {
    if (codes.includes(code)) { showToast('已在名单中，不重复添加'); return; }
    if (codes.length >= MAX_PICKS) { showToast(`最多 ${MAX_PICKS} 款，请先移除一款`); return; }
    setCodes([...codes, code]);
  };

  const handleSave = async () => {
    if (!/^\d{4}-\d{2}$/.test(month)) { setSaveError('月份格式应为 YYYY-MM，如 2026-12'); return; }
    setSaving(true);
    setSaveError(null);
    try {
      await savePicks({ month, codes });
      setLoadedFromDb(true);
      showToast(`本月严选已保存（${month}，${codes.length} 款），前台刷新即生效`);
    } catch (e: any) {
      setSaveError(e?.message || String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-[#2D2D2A]/10 p-5 sm:p-6 space-y-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h3 className="font-serif font-bold text-base text-[#2D2D2A]">本月严选好物 · 选品管理</h3>
          <p className="text-xs text-[#8C7E6A] mt-1 leading-relaxed">
            目录产品与 YX- 好物可混排，顺序即前台 NO. 顺序；首页展示前 5，频道展示全部。
            {loadedFromDb === true && ' 当前名单来自数据库。'}
            {loadedFromDb === false && ' 当前为静态默认名单（数据库未配置或表未建），保存后以数据库为准。'}
          </p>
        </div>
        <label className="text-xs text-[#8C7E6A] shrink-0">
          月份
          <input
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            placeholder="2026-12"
            className="ml-2 w-28 p-2 rounded-xl border border-[#2D2D2A]/15 font-mono text-sm text-[#2D2D2A]"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 已选列表 */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-[#2D2D2A]">已选 {codes.length} / {MAX_PICKS} 款</p>
          {codes.map((code, i) => {
            const n = nameOf(code);
            return (
              <div key={code} className="flex items-center gap-2 p-2.5 rounded-2xl bg-[#F9F7F2] border border-[#D4AF37]/40">
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#1A2E1A] text-[#E8E2D5] font-mono shrink-0">NO.{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-serif font-bold text-[#2D2D2A] truncate">{n.cn}</p>
                  <p className="text-[10px] font-mono text-[#8C7E6A] truncate">{code} · {n.series}{n.en ? ` · ${n.en}` : ''}</p>
                </div>
                <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="上移" className="p-2 rounded-lg hover:bg-white disabled:opacity-30 cursor-pointer"><ArrowUp className="w-4 h-4" /></button>
                <button onClick={() => move(i, 1)} disabled={i === codes.length - 1} aria-label="下移" className="p-2 rounded-lg hover:bg-white disabled:opacity-30 cursor-pointer"><ArrowDown className="w-4 h-4" /></button>
                <button onClick={() => setCodes(codes.filter((c) => c !== code))} aria-label="移除" className="p-2 rounded-lg hover:bg-white text-[#D75437] cursor-pointer"><Trash2 className="w-4 h-4" /></button>
              </div>
            );
          })}
          {!codes.length && <p className="text-xs text-[#8C7E6A]">名单为空，从右侧候选池添加。</p>}
        </div>

        {/* 候选池 */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-[#2D2D2A]">候选池（目录 {products.length} 款 + 严选 {CURATED_PRODUCTS.length} 款）</p>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8C7E6A]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜名称 / 拼音 / 编号，如 玫瑰 / meigui / YX-"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#2D2D2A]/15 text-sm"
            />
          </div>
          <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-1">
            {candidates.map((c) => {
              const selected = codes.includes(c.code);
              return (
                <button
                  key={c.code}
                  onClick={() => add(c.code)}
                  disabled={selected}
                  className={`w-full flex items-center gap-2 p-2.5 rounded-2xl border text-left transition-all ${selected ? 'bg-[#1A2E1A]/5 border-[#1A2E1A]/10 opacity-50' : 'bg-white border-[#2D2D2A]/10 hover:border-[#D4AF37] cursor-pointer'}`}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-serif font-bold text-[#2D2D2A] truncate">{c.cn}</p>
                    <p className="text-[10px] font-mono text-[#8C7E6A] truncate">{c.code} · {c.series}{c.en ? ` · ${c.en}` : ''}</p>
                  </div>
                  {selected ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <Plus className="w-4 h-4 text-[#8C7E6A] shrink-0" />}
                </button>
              );
            })}
            {!candidates.length && <p className="text-xs text-[#8C7E6A]">没有匹配的候选。</p>}
          </div>
        </div>
      </div>

      {saveError && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
          <p className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" /> 保存失败：{saveError}
          </p>
          <p className="text-xs text-amber-800/80">若提示表不存在，请在 Supabase SQL Editor 执行以下建表 SQL 后再保存：</p>
          <pre className="text-[11px] font-mono bg-white/70 rounded-xl p-3 overflow-x-auto whitespace-pre">{SITE_CONFIG_SQL}</pre>
        </div>
      )}

      <div className="flex justify-end">
        <button
          onClick={handleSave}
          disabled={saving || !codes.length}
          className="flex items-center gap-2 px-6 py-3 rounded-full bg-[#1A2E1A] text-[#E8E2D5] font-serif font-bold text-sm disabled:opacity-40 cursor-pointer"
        >
          <Save className="w-4 h-4" /> {saving ? '保存中…' : '保存本月严选'}
        </button>
      </div>
    </div>
  );
};

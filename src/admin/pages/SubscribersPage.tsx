import React, { useEffect, useMemo, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { SkTable } from '../components/Skeleton';
import { Mail, Search, Download, RefreshCw, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../components/Toast';

/**
 * 订阅者名单（Phase 2）：subscribers 表（前台月度寻香期刊表单写入）。
 * RLS：anon 仅可插入，管理员可读/删。支持搜索与 CSV 导出做月度邮件。
 */
interface Subscriber {
  id: string;
  email: string;
  topics: string[] | null;
  source: string | null;
  created_at: string;
}

export default function SubscribersPage() {
  const { success, error } = useToast();
  const [rows, setRows] = useState<Subscriber[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const { data, error: err } = await supabase
      .from('subscribers')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1000);
    if (err) {
      setDbError(err.message);
      setRows([]);
    } else {
      setDbError(null);
      setRows((data || []) as Subscriber[]);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.email.toLowerCase().includes(q) || (r.topics || []).join(' ').includes(search.trim()));
  }, [rows, search]);

  const exportCSV = () => {
    if (!filtered.length) return;
    const header = ['邮箱', '订阅主题', '来源', '订阅时间'];
    const lines = filtered.map((r) =>
      [r.email, (r.topics || []).join('；'), r.source || '', new Date(r.created_at).toLocaleString('zh-CN')]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob(['﻿' + [header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `UNIO_订阅者名单_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    success(`已导出 ${filtered.length} 位订阅者`);
  };

  const remove = async (r: Subscriber) => {
    if (!confirm(`删除订阅者 ${r.email}？`)) return;
    const { error: err } = await supabase.from('subscribers').delete().eq('id', r.id);
    if (err) { error('删除失败：' + err.message); return; }
    setRows((prev) => prev.filter((x) => x.id !== r.id));
    success('已删除');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="font-serif text-xl font-bold text-[#1A2E1A] flex items-center gap-2">
            <Mail size={20} className="text-[#D4AF37]" /> 订阅者名单
          </h2>
          <p className="text-xs text-slate-500 mt-1">月度寻香期刊订阅者共 {rows.length} 位；导出 CSV 用于每月严选邮件。</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-500 hover:border-[#d2c4ad]">
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> 刷新
          </button>
          <button onClick={exportCSV} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#2c2a26] text-[#d2c4ad] text-xs font-bold">
            <Download size={13} /> 导出 CSV
          </button>
        </div>
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索邮箱 / 主题…"
          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#d2c4ad]/50"
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <SkTable cols={3} rows={5} />
        ) : dbError ? (
          <p className="p-8 text-center text-sm text-amber-600">读取失败：{dbError}</p>
        ) : filtered.length === 0 ? (
          <EmptyState title="暂无订阅者" hint="前台期刊表单订阅后自动入名单；有订阅后可在此导出 CSV 发月度严选邮件。" />
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((r) => (
              <div key={r.id} className="px-4 py-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#2D2D2A] truncate">{r.email}</p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {(r.topics || []).join(' · ') || '未选主题'} · {new Date(r.created_at).toLocaleDateString('zh-CN')}
                  </p>
                </div>
                <button onClick={() => remove(r)} title="删除" aria-label={`删除订阅者 ${r.email}`} className="p-1.5 hover:bg-red-50 rounded-lg shrink-0">
                  <Trash2 size={14} className="text-red-400" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

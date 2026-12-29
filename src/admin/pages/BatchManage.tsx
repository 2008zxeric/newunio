import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { productService } from '../../lib/dataService';
import type { Product } from '../../lib/database.types';
import { useToast } from '../components/Toast';
import { EmptyState } from '../components/EmptyState';
import { SkTable } from '../components/Skeleton';
import {
  fetchAdminBatches, expiryLevel, fefoSort, stockBasis,
  BATCH_STATUS_LABEL, type ProductBatch,
} from '../../lib/batches';

/**
 * 批次 / COA / MSDS 后台（2026-12-29，蓝图 §3.3）。
 * FEFO 序列表、临期预警（≤180 天黄 / ≤90 天红 / 过期冻结提示）、
 * 批次登记与 COA/MSDS 文件（上传 product-images 桶或粘贴链接）、公开开关控制前台溯源展示。
 * migration 20261229030000 未执行时提示未就绪，不报错崩页。
 */
const inputCls = 'px-3 py-2 rounded-lg border border-line bg-paper text-sm min-h-[44px] w-full';
const btnCls = 'px-4 min-h-[44px] rounded-lg bg-ink text-[#d2c4ad] text-sm font-semibold disabled:opacity-40';

const LEVEL_STYLE: Record<string, string> = {
  expired: 'bg-red-100 text-red-700', critical: 'bg-red-50 text-red-600',
  warning: 'bg-amber-50 text-amber-700', ok: 'bg-emerald-50 text-emerald-700',
  unknown: 'bg-black/5 text-muted',
};
const LEVEL_LABEL: Record<string, string> = {
  expired: '已过期·冻结不可售', critical: '临期≤90天', warning: '临期≤180天', ok: '效期正常', unknown: '无效期',
};

interface FormState {
  id: string; product_id: string; batch_no: string; production_date: string; expiry_date: string;
  shelf_months: string; quantity_ml: string; quantity_pieces: string;
  remaining_ml: string; remaining_pieces: string; status: ProductBatch['status'];
  coa_url: string; msds_url: string; is_public: boolean; note: string;
}
const emptyForm: FormState = {
  id: '', product_id: '', batch_no: '', production_date: '', expiry_date: '', shelf_months: '24',
  quantity_ml: '', quantity_pieces: '', remaining_ml: '', remaining_pieces: '',
  status: 'active', coa_url: '', msds_url: '', is_public: false, note: '',
};

export default function BatchManage() {
  const { success, error } = useToast();
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [batches, setBatches] = useState<ProductBatch[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'expiring' | 'expired' | 'no-coa' | 'public'>('all');
  const [form, setForm] = useState<FormState>(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const [b, prods] = await Promise.all([
      fetchAdminBatches(),
      productService.getAll().catch(() => [] as Product[]),
    ]);
    setDbError(b.error ? `批次表未就绪（migration 20261229030000 未执行？）：${b.error}` : null);
    setBatches(fefoSort(b.rows));
    setProducts(prods);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const prodById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const stats = useMemo(() => {
    const active = batches.filter((b) => b.status === 'active');
    return {
      total: batches.length,
      expiring: active.filter((b) => ['warning', 'critical'].includes(expiryLevel(b.expiry_date).level)).length,
      expired: active.filter((b) => expiryLevel(b.expiry_date).level === 'expired').length,
      noCoa: active.filter((b) => !b.coa_url).length,
      stockNotice: products.filter((p) => p.is_active && !stockBasis(p).sellable).length,
    };
  }, [batches, products]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return batches.filter((b) => {
      const p = prodById.get(b.product_id);
      if (q && !`${p?.code || ''} ${p?.name_cn || ''} ${b.batch_no}`.toLowerCase().includes(q)) return false;
      const lvl = expiryLevel(b.expiry_date).level;
      if (filter === 'expiring') return b.status === 'active' && (lvl === 'warning' || lvl === 'critical');
      if (filter === 'expired') return lvl === 'expired' || b.status === 'expired';
      if (filter === 'no-coa') return b.status === 'active' && !b.coa_url;
      if (filter === 'public') return b.is_public;
      return true;
    });
  }, [batches, search, filter, prodById]);

  const setF = (k: keyof FormState, v: any) => setForm((f) => {
    const next = { ...f, [k]: v };
    // 生产日期 + 保质月数自动算有效期（可再手改）
    if ((k === 'production_date' || k === 'shelf_months') && next.production_date && Number(next.shelf_months) > 0) {
      const d = new Date(next.production_date);
      d.setMonth(d.getMonth() + Number(next.shelf_months));
      next.expiry_date = d.toISOString().slice(0, 10);
    }
    return next;
  });

  const uploadFile = async (kind: 'coa' | 'msds', file: File) => {
    if (file.size > 20 * 1024 * 1024) { error('文件不能超过 20MB'); return; }
    setUploading(kind);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'pdf';
      const path = `coa-msds/${form.batch_no || 'batch'}_${kind}_${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('product-images')
        .upload(path, file, { cacheControl: '31536000', contentType: file.type || 'application/pdf' });
      if (upErr) throw upErr;
      const url = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
      setF(kind === 'coa' ? 'coa_url' : 'msds_url', url);
      success(`${kind.toUpperCase()} 已上传，保存批次后生效`);
    } catch (e: any) { error('上传失败：' + (e?.message || e)); }
    finally { setUploading(null); }
  };

  const save = async () => {
    if (!form.product_id || !form.batch_no.trim()) { error('请选择商品并填写批号'); return; }
    const num = (s: string) => (s.trim() === '' ? null : Number(s));
    const payload: Record<string, any> = {
      product_id: form.product_id, batch_no: form.batch_no.trim(),
      production_date: form.production_date || null, expiry_date: form.expiry_date || null,
      quantity_ml: num(form.quantity_ml), quantity_pieces: num(form.quantity_pieces),
      remaining_ml: num(form.remaining_ml) ?? num(form.quantity_ml),
      remaining_pieces: num(form.remaining_pieces) ?? num(form.quantity_pieces),
      status: form.status, coa_url: form.coa_url.trim() || null,
      coa_file_name: form.coa_url ? `${form.batch_no.trim()} COA` : null,
      msds_url: form.msds_url.trim() || null,
      msds_file_name: form.msds_url ? `${form.batch_no.trim()} MSDS` : null,
      is_public: form.is_public, note: form.note.trim() || null,
      updated_at: new Date().toISOString(),
    };
    const { error: err } = form.id
      ? await supabase.from('product_batches').update(payload).eq('id', form.id)
      : await supabase.from('product_batches').insert(payload);
    if (err) { error('保存失败：' + err.message); return; }
    success(form.id ? '批次已更新' : '批次已登记');
    setForm(emptyForm); setShowForm(false); load();
  };

  const edit = (b: ProductBatch) => {
    setForm({
      id: b.id, product_id: b.product_id, batch_no: b.batch_no,
      production_date: b.production_date || '', expiry_date: b.expiry_date || '', shelf_months: '24',
      quantity_ml: b.quantity_ml?.toString() || '', quantity_pieces: b.quantity_pieces?.toString() || '',
      remaining_ml: b.remaining_ml?.toString() || '', remaining_pieces: b.remaining_pieces?.toString() || '',
      status: b.status, coa_url: b.coa_url || '', msds_url: b.msds_url || '',
      is_public: b.is_public, note: b.note || '',
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const togglePublic = async (b: ProductBatch) => {
    const { error: err } = await supabase.from('product_batches')
      .update({ is_public: !b.is_public, updated_at: new Date().toISOString() }).eq('id', b.id);
    if (err) { error('切换失败：' + err.message); return; }
    setBatches((prev) => prev.map((x) => (x.id === b.id ? { ...x, is_public: !b.is_public } : x)));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold">批次 / COA / MSDS</h1>
        <button className={btnCls} onClick={() => { setForm(emptyForm); setShowForm((s) => !s); }}>
          {showForm ? '收起' : '+ 登记批次'}
        </button>
      </div>

      <div className="rounded-card border border-line bg-paper p-3 text-xs leading-relaxed text-muted">
        <b className="text-ink">库存口径：</b>件数轨 <code>stock_quantity</code>（成品/礼盒瓶数）与 ml 轨
        <code> remaining_ml</code>（散装进货−销售）任一 &gt;0 即可售；单轨有货是正常形态；
        双轨均 0 记「库存提示」（当前 {stats.stockNotice} 款在售），不进待办红点。
        批次按 FEFO（有效期最早先出）排序，发货自动记录实际批次到订单追溯。
      </div>

      {dbError && <div className="rounded-card border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">{dbError}</div>}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
        {[
          ['批次总数', stats.total], ['临期预警', stats.expiring],
          ['已过期在售', stats.expired], ['在售缺 COA', stats.noCoa],
        ].map(([label, v]) => (
          <div key={label as string} className="rounded-card border border-line bg-paper p-3">
            <div className="text-xl font-bold">{v as number}</div>
            <div className="text-xs text-muted">{label as string}</div>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="rounded-card border border-line bg-paper p-4 space-y-3">
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="text-xs text-muted">商品
              <select className={inputCls} value={form.product_id} onChange={(e) => setF('product_id', e.target.value)}>
                <option value="">请选择商品…</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name_cn}</option>)}
              </select>
            </label>
            <label className="text-xs text-muted">批号
              <input className={inputCls} value={form.batch_no} onChange={(e) => setF('batch_no', e.target.value)} placeholder="如 202612A" />
            </label>
            <label className="text-xs text-muted">状态
              <select className={inputCls} value={form.status} onChange={(e) => setF('status', e.target.value)}>
                {Object.entries(BATCH_STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label className="text-xs text-muted">生产日期
              <input type="date" className={inputCls} value={form.production_date} onChange={(e) => setF('production_date', e.target.value)} />
            </label>
            <label className="text-xs text-muted">保质期（月，自动算有效期）
              <input type="number" className={inputCls} value={form.shelf_months} onChange={(e) => setF('shelf_months', e.target.value)} />
            </label>
            <label className="text-xs text-muted">有效期
              <input type="date" className={inputCls} value={form.expiry_date} onChange={(e) => setF('expiry_date', e.target.value)} />
            </label>
            <label className="text-xs text-muted">入库 ml
              <input type="number" className={inputCls} value={form.quantity_ml} onChange={(e) => setF('quantity_ml', e.target.value)} />
            </label>
            <label className="text-xs text-muted">入库件数
              <input type="number" className={inputCls} value={form.quantity_pieces} onChange={(e) => setF('quantity_pieces', e.target.value)} />
            </label>
            <label className="text-xs text-muted">剩余 ml / 件（留空=入库数）
              <div className="flex gap-2">
                <input type="number" className={inputCls} value={form.remaining_ml} onChange={(e) => setF('remaining_ml', e.target.value)} placeholder="ml" />
                <input type="number" className={inputCls} value={form.remaining_pieces} onChange={(e) => setF('remaining_pieces', e.target.value)} placeholder="件" />
              </div>
            </label>
          </div>
          {(['coa', 'msds'] as const).map((kind) => (
            <div key={kind} className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold w-14">{kind.toUpperCase()}</span>
              <input className={`${inputCls} flex-1 min-w-[200px]`} placeholder={`${kind.toUpperCase()} 文件链接（无文件留空，不伪造编号）`}
                value={kind === 'coa' ? form.coa_url : form.msds_url}
                onChange={(e) => setF(kind === 'coa' ? 'coa_url' : 'msds_url', e.target.value)} />
              <label className="px-3 min-h-[44px] inline-flex items-center rounded-lg border border-line text-sm cursor-pointer">
                {uploading === kind ? '上传中…' : '上传文件'}
                <input type="file" accept=".pdf,image/*" className="hidden"
                  onChange={(e) => e.target.files?.[0] && uploadFile(kind, e.target.files[0])} />
              </label>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.is_public} onChange={(e) => setF('is_public', e.target.checked)} />
              前台溯源页公开此批次
            </label>
            <input className={`${inputCls} flex-1 min-w-[160px]`} placeholder="备注" value={form.note} onChange={(e) => setF('note', e.target.value)} />
            <button className={btnCls} onClick={save}>{form.id ? '保存修改' : '登记批次'}</button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <input className={`${inputCls} flex-1 min-w-[180px]`} placeholder="搜编码 / 商品 / 批号…"
          value={search} onChange={(e) => setSearch(e.target.value)} />
        {([['all', '全部'], ['expiring', '临期'], ['expired', '过期'], ['no-coa', '缺COA'], ['public', '已公开']] as const).map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)}
            className={`px-3 min-h-[44px] rounded-lg border text-sm ${filter === v ? 'bg-ink text-[#d2c4ad] border-ink' : 'border-line bg-paper'}`}>{l}</button>
        ))}
      </div>

      {loading ? <SkTable cols={8} /> : rows.length === 0 ? (
        <EmptyState title="暂无批次" hint="登记第一批后，这里按 FEFO 显示临期与 COA 状态；前台溯源只展示已公开批次。" />
      ) : (
        <div className="rounded-card border border-line bg-paper overflow-x-auto">
          <table className="w-full text-sm min-w-[760px]">
            <thead><tr className="text-left text-xs text-muted border-b border-line">
              <th className="p-3">商品 / 批号</th><th className="p-3">生产 → 有效期</th>
              <th className="p-3">效期状态</th><th className="p-3">剩余</th>
              <th className="p-3">COA / MSDS</th><th className="p-3">状态</th><th className="p-3">公开</th><th className="p-3"></th>
            </tr></thead>
            <tbody>
              {rows.map((b) => {
                const p = prodById.get(b.product_id);
                const exp = expiryLevel(b.expiry_date);
                return (
                  <tr key={b.id} className="border-b border-line/60">
                    <td className="p-3"><div className="font-semibold">{p?.name_cn || '—'}</div>
                      <div className="text-xs text-muted font-mono">{p?.code} · 批 {b.batch_no}</div></td>
                    <td className="p-3 text-xs">{b.production_date || '—'} → {b.expiry_date || '—'}</td>
                    <td className="p-3"><span className={`px-2 py-0.5 rounded-full text-xs ${LEVEL_STYLE[exp.level]}`}>
                      {LEVEL_LABEL[exp.level]}{exp.days !== null && exp.level !== 'expired' ? ` · ${exp.days}天` : ''}</span></td>
                    <td className="p-3 text-xs">{b.remaining_ml ?? '—'} ml / {b.remaining_pieces ?? '—'} 件</td>
                    <td className="p-3 text-xs space-x-2">
                      {b.coa_url ? <a className="underline" href={b.coa_url} target="_blank" rel="noreferrer">COA</a> : <span className="text-red-500">缺COA</span>}
                      {b.msds_url ? <a className="underline" href={b.msds_url} target="_blank" rel="noreferrer">MSDS</a> : <span className="text-muted">无MSDS</span>}
                    </td>
                    <td className="p-3 text-xs">{BATCH_STATUS_LABEL[b.status]}</td>
                    <td className="p-3"><button className="text-xs underline" onClick={() => togglePublic(b)}>{b.is_public ? '已公开' : '未公开'}</button></td>
                    <td className="p-3"><button className="text-xs underline" onClick={() => edit(b)}>编辑</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

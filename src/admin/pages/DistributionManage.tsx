import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../components/Toast';
import { EmptyState } from '../components/EmptyState';
import { SkTable } from '../components/Skeleton';

/**
 * 分销双轨后台（2026-12-29，蓝图 §5）：联盟推广员 / 佣金台账 / 批发客户 / 规则。
 * 一层联盟 + 批发差价，账目分开；默认佣金 10%、冻结 14 天、批发 7 折 MOQ 12 件均为暂定可改。
 */
interface Affiliate { id: string; code: string; name: string; email: string | null; commission_rate: number | null; status: string; note: string | null; created_at: string }
interface Commission { id: string; order_id: string; affiliate_code: string; base_amount: number; currency: string; rate: number; amount: number; status: string; self_purchase_flag: boolean; frozen_until: string | null; created_at: string }
interface Wholesale { id: string; code: string; name: string; email: string | null; tier: string; discount_rate: number; moq_qty: number; moq_amount: number; status: string; created_at: string }

const STATUS_LABEL: Record<string, string> = {
  pending: '待结算', frozen: '冻结中', withdrawable: '可提现', paid: '已提现', void: '已作废',
  active: '启用', paused: '停用',
};
const inputCls = 'px-3 py-2 rounded-lg border border-line bg-paper text-sm min-h-[44px]';
const btnCls = 'px-4 min-h-[44px] rounded-lg bg-ink text-[#d2c4ad] text-sm font-semibold disabled:opacity-40';

export default function DistributionManage() {
  const { success, error } = useToast();
  const [tab, setTab] = useState<'affiliates' | 'commissions' | 'wholesale' | 'config'>('affiliates');
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [affiliates, setAffiliates] = useState<Affiliate[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [wholesale, setWholesale] = useState<Wholesale[]>([]);
  const [config, setConfig] = useState({ commission_rate: 0.1, freeze_days: 14, attribution_days: 30 });
  const [form, setForm] = useState({ code: '', name: '', email: '', rate: '', tier: '普通代理', discount: '0.7', moqQty: '12', moqAmount: '0' });

  const load = async () => {
    setLoading(true);
    const [a, c, w, cfg] = await Promise.all([
      supabase.from('affiliates').select('*').order('created_at', { ascending: false }),
      supabase.from('commissions').select('*').order('created_at', { ascending: false }).limit(500),
      supabase.from('wholesale_customers').select('*').order('created_at', { ascending: false }),
      supabase.from('distribution_config').select('*').eq('id', 1).maybeSingle(),
    ]);
    const err = a.error || c.error || w.error;
    setDbError(err ? `分销表未就绪（migration 20261229020000 未执行？）：${err.message}` : null);
    setAffiliates((a.data || []) as Affiliate[]);
    setCommissions((c.data || []) as Commission[]);
    setWholesale((w.data || []) as Wholesale[]);
    if (cfg.data) setConfig(cfg.data as any);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const totals = useMemo(() => {
    const by: Record<string, number> = {};
    commissions.forEach((c) => { by[c.status] = (by[c.status] || 0) + Number(c.amount || 0); });
    return by;
  }, [commissions]);

  const addAffiliate = async () => {
    if (!form.code.trim() || !form.name.trim()) return;
    const { error: err } = await supabase.from('affiliates').insert({
      code: form.code.trim().toUpperCase(), name: form.name.trim(),
      email: form.email.trim() || null,
      commission_rate: form.rate ? Number(form.rate) / 100 : null,
    });
    if (err) return error(`新增失败：${err.message}`);
    success('推广员已新增，专属链接 ?ref=' + form.code.trim().toUpperCase());
    setForm({ ...form, code: '', name: '', email: '', rate: '' }); load();
  };
  const addWholesale = async () => {
    if (!form.code.trim() || !form.name.trim()) return;
    const { error: err } = await supabase.from('wholesale_customers').insert({
      code: form.code.trim().toUpperCase(), name: form.name.trim(),
      email: form.email.trim() || null, tier: form.tier,
      discount_rate: Number(form.discount) || 0.7,
      moq_qty: Number(form.moqQty) || 0, moq_amount: Number(form.moqAmount) || 0,
    });
    if (err) return error(`新增失败：${err.message}`);
    success('批发客户已新增');
    setForm({ ...form, code: '', name: '', email: '' }); load();
  };
  const toggleStatus = async (table: string, id: string, status: string) => {
    const { error: err } = await supabase.from(table).update({ status: status === 'active' ? 'paused' : 'active' }).eq('id', id);
    if (err) return error(err.message);
    load();
  };
  const setCommissionStatus = async (id: string, status: string) => {
    const { error: err } = await supabase.from('commissions')
      .update({ status, updated_at: new Date().toISOString() }).eq('id', id);
    if (err) return error(err.message);
    success(`佣金已改为「${STATUS_LABEL[status]}」`); load();
  };
  const saveConfig = async () => {
    const { error: err } = await supabase.from('distribution_config')
      .update({ ...config, updated_at: new Date().toISOString() }).eq('id', 1);
    if (err) return error(err.message);
    success('分销规则已保存');
  };

  const tabs = [
    { k: 'affiliates', label: `联盟推广员（${affiliates.length}）` },
    { k: 'commissions', label: `佣金台账（${commissions.length}）` },
    { k: 'wholesale', label: `批发客户（${wholesale.length}）` },
    { k: 'config', label: '规则设置' },
  ] as const;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-ink">分销双轨</h2>
        <p className="text-xs text-slate-500 mt-1">一层联盟佣金 + 代理批发差价，账目分开、一单只走一轨；批发单不产生佣金，疑似自购自动标记作废。</p>
      </div>
      {dbError && <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">{dbError}</div>}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button key={t.k} onClick={() => setTab(t.k)}
            className={`px-4 min-h-[44px] rounded-full text-sm font-semibold ${tab === t.k ? 'bg-ink text-[#d2c4ad]' : 'bg-paper border border-line'}`}>{t.label}</button>
        ))}
      </div>
      {loading ? <SkTable cols={6} rows={5} /> : (
        <>
          {tab === 'affiliates' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2 bg-paper rounded-card border border-line p-3">
                <input className={inputCls} placeholder="推广码（如 ROSE10）" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
                <input className={inputCls} placeholder="推广员姓名" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <input className={inputCls} placeholder="邮箱（防自购比对）" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                <input className={inputCls} placeholder="佣金%（空=默认10%暂定）" inputMode="decimal" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} />
                <button className={btnCls} onClick={addAffiliate} disabled={!form.code.trim() || !form.name.trim()}>新增推广员</button>
              </div>
              {affiliates.length === 0 ? <EmptyState title="暂无推广员" hint="新增后分享专属链接 https://www.unioaroma.com/?ref=推广码 或结账填码" /> : (
                <div className="overflow-x-auto bg-paper rounded-card border border-line">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-slate-500 border-b border-line"><th className="p-3">推广码</th><th className="p-3">姓名</th><th className="p-3">邮箱</th><th className="p-3">佣金率</th><th className="p-3">状态</th><th className="p-3">操作</th></tr></thead>
                    <tbody>{affiliates.map((a) => (
                      <tr key={a.id} className="border-b border-line/50">
                        <td className="p-3 font-mono">{a.code}</td><td className="p-3">{a.name}</td>
                        <td className="p-3">{a.email || '—'}</td>
                        <td className="p-3">{a.commission_rate != null ? `${Math.round(a.commission_rate * 100)}%` : '默认'}</td>
                        <td className="p-3">{STATUS_LABEL[a.status] || a.status}</td>
                        <td className="p-3"><button className="underline min-h-[44px]" onClick={() => toggleStatus('affiliates', a.id, a.status)}>{a.status === 'active' ? '停用' : '启用'}</button></td>
                      </tr>))}</tbody>
                  </table>
                </div>
              )}
            </div>
          )}
          {tab === 'commissions' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2 text-sm">
                {['pending', 'frozen', 'withdrawable', 'paid', 'void'].map((s) => (
                  <span key={s} className="px-3 py-1.5 rounded-full bg-paper border border-line">{STATUS_LABEL[s]} ¥{(totals[s] || 0).toFixed(2)}</span>
                ))}
              </div>
              {commissions.length === 0 ? <EmptyState title="暂无佣金记录" hint="联盟订单成交后自动落账（待结算→冻结→可提现→已提现）" /> : (
                <div className="overflow-x-auto bg-paper rounded-card border border-line">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-slate-500 border-b border-line"><th className="p-3">订单</th><th className="p-3">推广码</th><th className="p-3">基数</th><th className="p-3">佣金</th><th className="p-3">状态</th><th className="p-3">流转</th></tr></thead>
                    <tbody>{commissions.map((c) => (
                      <tr key={c.id} className="border-b border-line/50">
                        <td className="p-3 font-mono">{c.order_id}{c.self_purchase_flag && <span className="ml-2 text-red-600 text-xs font-semibold">疑似自购</span>}</td>
                        <td className="p-3 font-mono">{c.affiliate_code}</td>
                        <td className="p-3">{c.currency} {Number(c.base_amount).toFixed(2)}</td>
                        <td className="p-3 font-semibold">{c.currency} {Number(c.amount).toFixed(2)}（{Math.round(c.rate * 100)}%）</td>
                        <td className="p-3">{STATUS_LABEL[c.status] || c.status}</td>
                        <td className="p-3">
                          <select className={inputCls} value={c.status} onChange={(e) => setCommissionStatus(c.id, e.target.value)} aria-label="佣金状态">
                            {['pending', 'frozen', 'withdrawable', 'paid', 'void'].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                          </select>
                        </td>
                      </tr>))}</tbody>
                  </table>
                </div>
              )}
            </div>
          )}
          {tab === 'wholesale' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2 bg-paper rounded-card border border-line p-3">
                <input className={inputCls} placeholder="批发码" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
                <input className={inputCls} placeholder="客户名称" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <input className={inputCls} placeholder="邮箱" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                <input className={inputCls} placeholder="等级" value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value })} />
                <input className={inputCls} placeholder="折扣率 0.7=7折暂定" inputMode="decimal" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} />
                <input className={inputCls} placeholder="MOQ件数" inputMode="numeric" value={form.moqQty} onChange={(e) => setForm({ ...form, moqQty: e.target.value })} />
                <input className={inputCls} placeholder="MOQ金额¥" inputMode="decimal" value={form.moqAmount} onChange={(e) => setForm({ ...form, moqAmount: e.target.value })} />
                <button className={btnCls} onClick={addWholesale} disabled={!form.code.trim() || !form.name.trim()}>新增批发客户</button>
              </div>
              {wholesale.length === 0 ? <EmptyState title="暂无批发客户" hint="批发客户结账填批发码，满 MOQ 按批发价结算且不产生佣金" /> : (
                <div className="overflow-x-auto bg-paper rounded-card border border-line">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-slate-500 border-b border-line"><th className="p-3">批发码</th><th className="p-3">客户</th><th className="p-3">等级</th><th className="p-3">批发价</th><th className="p-3">MOQ</th><th className="p-3">状态</th><th className="p-3">操作</th></tr></thead>
                    <tbody>{wholesale.map((w) => (
                      <tr key={w.id} className="border-b border-line/50">
                        <td className="p-3 font-mono">{w.code}</td><td className="p-3">{w.name}</td><td className="p-3">{w.tier}</td>
                        <td className="p-3">{Math.round(w.discount_rate * 100)} 折</td>
                        <td className="p-3">{w.moq_qty} 件{w.moq_amount ? ` / ¥${w.moq_amount}` : ''}</td>
                        <td className="p-3">{STATUS_LABEL[w.status] || w.status}</td>
                        <td className="p-3"><button className="underline min-h-[44px]" onClick={() => toggleStatus('wholesale_customers', w.id, w.status)}>{w.status === 'active' ? '停用' : '启用'}</button></td>
                      </tr>))}</tbody>
                  </table>
                </div>
              )}
            </div>
          )}
          {tab === 'config' && (
            <div className="bg-paper rounded-card border border-line p-4 space-y-3 max-w-lg">
              <label className="block text-sm">默认佣金率 %（暂定 10%）
                <input className={`${inputCls} block mt-1 w-full`} inputMode="decimal"
                  value={Math.round(config.commission_rate * 1000) / 10}
                  onChange={(e) => setConfig({ ...config, commission_rate: (Number(e.target.value) || 0) / 100 })} /></label>
              <label className="block text-sm">佣金冻结天数（暂定 14 天，覆盖退货窗口）
                <input className={`${inputCls} block mt-1 w-full`} inputMode="numeric" value={config.freeze_days}
                  onChange={(e) => setConfig({ ...config, freeze_days: Number(e.target.value) || 0 })} /></label>
              <label className="block text-sm">链接归因窗口天数
                <input className={`${inputCls} block mt-1 w-full`} inputMode="numeric" value={config.attribution_days}
                  onChange={(e) => setConfig({ ...config, attribution_days: Number(e.target.value) || 30 })} /></label>
              <button className={btnCls} onClick={saveConfig}>保存规则</button>
              <p className="text-xs text-slate-500">合规：一层联盟，只对真实销售计佣；不发展下线、不多级返利。提现门槛/方式待老板拍板后接入。</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

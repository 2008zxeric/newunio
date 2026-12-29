import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, Download, CreditCard, Landmark } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { EmptyState } from '../components/EmptyState';
import { SkTable } from '../components/Skeleton';
import { scanClaims, PAYMENT_CHANNELS, CLAIM_WORDS } from '../../lib/paymentCompliance';

/**
 * 合规清单（2026-12-29 支付核销+合规批）：
 * - 功效宣称扫描：全库商品文案医疗/治疗类禁用词命中清单（进待关注同口径），
 *   存量在售不自动下架，逐款改文案后自动消失。
 * - 支付通道配置：PayPal/线下现行，微信/支付宝/Stripe 灰置占位不伪造开通。
 * - 税务结构预留说明：订单税额/税率/目的地只记录不计算申报。
 */
interface Row {
  id: string; code: string | null; name_cn: string | null; display_name: string | null;
  is_active: boolean; hits: ReturnType<typeof scanClaims>;
}

export default function ComplianceManage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [onlyActive, setOnlyActive] = useState(true);

  useEffect(() => {
    (async () => {
      const { data, error: err } = await supabase
        .from('products')
        .select('id,code,name_cn,display_name,name_en,short_desc,description,benefits,usage,is_active')
        .limit(1000);
      if (err) { setError(`商品读取失败：${err.message}`); setLoading(false); return; }
      const all = (data || []) as any[];
      setTotal(all.length);
      setRows(all
        .map((p) => ({ ...p, hits: scanClaims(p) }))
        .filter((p) => p.hits.length > 0)
        .sort((a, b) => Number(b.is_active) - Number(a.is_active) || b.hits.length - a.hits.length));
      setLoading(false);
    })();
  }, []);

  const shown = useMemo(() => (onlyActive ? rows.filter((r) => r.is_active) : rows), [rows, onlyActive]);
  const activeCount = rows.filter((r) => r.is_active).length;

  const exportCSV = () => {
    const lines = [['编码', '商品', '状态', '命中字段', '禁用词', '上下文']];
    shown.forEach((r) => r.hits.forEach((h) => lines.push([
      r.code || '', r.display_name || r.name_cn || '', r.is_active ? '在售' : '已下架',
      h.field, h.word, h.snippet,
    ])));
    const csv = lines.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `UNIO_合规清单_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (loading) return <SkTable cols={4} rows={6} />;
  return (
    <div className="space-y-4">
      <div className="rounded-card border border-line bg-paper p-4 space-y-2">
        <p className="font-bold flex items-center gap-2 text-sm">
          <ShieldAlert className="w-4 h-4 text-warn" /> 功效宣称合规扫描
        </p>
        <p className="text-xs text-muted leading-relaxed">
          已扫 {total} 款商品文案（名称/短描述/详细描述/功效/使用说明），禁用词 {CLAIM_WORDS.length} 个（医疗/治疗类中英）。
          命中 {rows.length} 款（在售 {activeCount} 款）已同步进「待关注」；存量在售不自动下架，
          请逐款把治疗宣称改成体验描述（如「舒缓身心」），改完自动消失。精油不得宣称治疗疾病，
          欧盟 GPSR/美国 FDA 对化妆品功效宣称均有约束，上架向导自检同口径警告。
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <button onClick={() => setOnlyActive(!onlyActive)}
            className="px-3 py-2 rounded-control border border-line text-xs font-semibold min-h-[44px]">
            {onlyActive ? '显示全部（含已下架）' : '只看在售'}
          </button>
          <button onClick={exportCSV} disabled={!shown.length}
            className="px-3 py-2 rounded-control bg-ink text-paper text-xs font-bold min-h-[44px] inline-flex items-center gap-1.5 disabled:opacity-40">
            <Download size={14} /> 导出清单 CSV
          </button>
        </div>
        {error && <p className="text-xs text-bad">{error}</p>}
      </div>

      {shown.length === 0 ? (
        <EmptyState title="无合规命中" hint="当前筛选下商品文案未含医疗/治疗类禁用词" />
      ) : (
        <div className="space-y-2">
          {shown.map((r) => (
            <div key={r.id} className="rounded-card border border-warn/40 bg-paper p-3.5 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] text-gold">{r.code || '无编码'}</span>
                <span className="font-semibold text-sm">{r.display_name || r.name_cn || '未命名'}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border ${r.is_active ? 'border-bad/40 text-bad bg-bad/5' : 'border-line text-muted'}`}>
                  {r.is_active ? '在售 · 优先改' : '已下架'}
                </span>
                <Link to={`/admin/products/wizard?id=${r.id}`}
                  className="ml-auto text-xs font-semibold text-gold underline underline-offset-2 min-h-[44px] inline-flex items-center">
                  去修正文案 →
                </Link>
              </div>
              {r.hits.map((h, i) => (
                <p key={i} className="text-xs leading-relaxed">
                  <span className="text-muted">{h.field}</span> 含「<span className="text-bad font-semibold">{h.word}</span>」
                  <span className="text-muted"> · …{h.snippet}…</span>
                </p>
              ))}
            </div>
          ))}
        </div>
      )}

      <div className="rounded-card border border-line bg-paper p-4 space-y-3">
        <p className="font-bold flex items-center gap-2 text-sm">
          <CreditCard className="w-4 h-4 text-gold" /> 支付通道配置
        </p>
        {PAYMENT_CHANNELS.map((c) => (
          <div key={c.id} className={`flex flex-wrap items-center gap-2 text-xs ${c.enabled ? '' : 'opacity-50'}`}>
            <span className="font-semibold w-44">{c.label}</span>
            <span className={`px-2 py-0.5 rounded-full border ${c.enabled ? 'border-ok/40 text-ok bg-ok/5' : 'border-line text-muted'}`}>
              {c.enabled ? '已启用' : '未开通'}
            </span>
            <span className="text-muted flex-1 min-w-[200px]">{c.note}</span>
            {!c.enabled && (
              <button disabled className="px-3 py-2 rounded-control border border-line text-xs font-semibold cursor-not-allowed min-h-[44px]">
                配置（待资质）
              </button>
            )}
          </div>
        ))}
        <p className="text-[11px] text-muted leading-relaxed">
          PayPal 服务端 webhook 核验需 PayPal secret 配置到服务端环境后接入（密钥绝不进前端）；
          接入前以「订单管理 → 待核销队列」手动核销 + 金额/币种对账校验为准，异常单标红强制确认。
        </p>
      </div>

      <div className="rounded-card border border-line bg-paper p-4 space-y-2">
        <p className="font-bold flex items-center gap-2 text-sm">
          <Landmark className="w-4 h-4 text-gold" /> 税务结构预留
        </p>
        <p className="text-xs text-muted leading-relaxed">
          订单已预留税额 / 税率 / 目的地国家字段（订单详情可登记），仅作记录与未来申报对账，
          系统不自动计算税额、不作申报。欧盟 VAT/IOSS、英国 VAT 等注册与申报需税务专业人士确认后启用。
        </p>
      </div>
    </div>
  );
}

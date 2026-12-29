import React, { useEffect, useState } from 'react';
import { fetchPublicBatches, type PublicBatch } from '../lib/batches';

/**
 * 前台批次溯源（2026-12-29）：只展示后台已公开的真实批次与 COA/MSDS 文件。
 * 无公开批次时明示「整理中」，绝不展示拼造的 COA 编号/批次号。
 */
export default function BatchTraceability({ code, lang }: { code: string; lang: string }) {
  const [rows, setRows] = useState<PublicBatch[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetchPublicBatches(code).then((r) => { if (alive) setRows(r); });
    return () => { alive = false; };
  }, [code]);
  const L = (cn: string, en: string) => (lang === 'en' ? en : cn);

  if (rows === null) {
    return <div className="p-5 rounded-2xl bg-[#EFEDE7] border border-[#8C7E6A]/20 text-xs text-[#8C7E6A]">
      {L('批次信息加载中…', 'Loading batch information…')}
    </div>;
  }
  if (!rows.length) {
    return (
      <div className="p-5 rounded-2xl bg-[#EFEDE7] border border-[#8C7E6A]/20 space-y-2 text-xs leading-relaxed">
        <p className="font-bold text-[#1C2E20]">{L('批次 COA 文件整理中', 'Batch COA on file — publishing soon')}</p>
        <p className="text-[#8C7E6A]">
          {L('本款当前批次的 COA / MSDS 文件正在归档上架。如需调阅气相色谱 (GC-MS) 报告或 MSDS，请联系 2026unio@gmail.com，我们按实际发货批次提供。',
             'COA / MSDS documents for the current batch are being archived. For the GC-MS report or MSDS of your shipped batch, contact 2026unio@gmail.com.')}
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {rows.map((b) => (
        <div key={b.batch_no} className="p-5 rounded-2xl bg-[#EFEDE7] border border-[#8C7E6A]/20 space-y-3">
          <div className="flex items-center justify-between border-b border-[#8C7E6A]/20 pb-2">
            <span className="font-mono text-xs font-bold text-[#1C2E20]">{L('生产追溯批次号', 'Batch No.')}</span>
            <span className="font-mono text-xs text-[#8C7E6A]">{b.batch_no}</span>
          </div>
          <div className="flex items-center justify-between border-b border-[#8C7E6A]/20 pb-2">
            <span className="font-mono text-xs font-bold text-[#1C2E20]">{L('生产日期 / 有效期', 'Produced / Expires')}</span>
            <span className="font-mono text-xs text-[#8C7E6A]">{b.production_date || '—'} / {b.expiry_date || '—'}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {b.coa_url
              ? <a href={b.coa_url} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-full bg-[#1C2E20] text-[#E8DAC8] text-xs font-semibold">{L('查看 COA 报告', 'View COA')}</a>
              : <span className="text-xs text-[#8C7E6A]">{L('COA 文件整理中', 'COA publishing soon')}</span>}
            {b.msds_url && (
              <a href={b.msds_url} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-full border border-[#8C7E6A]/40 text-[#1C2E20] text-xs font-semibold">{L('查看 MSDS', 'View MSDS')}</a>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// 待关注队列模式（UX-3）：逐款处理，改完自动下一款，全程不回列表。
// 字段行内即改即存（父级乐观更新+审计+撤销）；底部主按钮「上架并下一款」。
import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Package, SkipForward, ToggleLeft, ToggleRight, X } from 'lucide-react';
import type { Product } from '../../lib/database.types';
import { adminTokens } from '../lib/adminTokens';
import {
  PRICE_FIELDS, PRICE_FIELD_LABELS, blockingIssues, noticeIssues,
  primaryPriceField, type PriceField,
} from '../lib/productAttention';
import { InlineNumber, InlineText } from './InlineEdit';

interface Props {
  product: Product;
  /** 当前第几款（1 起） */
  position: number;
  total: number;
  canEdit: boolean;
  canToggle: boolean;
  busy: boolean;
  onPatch: (product: Product, patch: Partial<Product>, label: string) => Promise<void>;
  /** 上架（如未上架）并进入下一款；已是最后一款则结束 */
  onActivateAndNext: () => void;
  onSkip: () => void;
  onExit: () => void;
  onOpenFullEdit: (product: Product) => void;
}

export default function AttentionQueue({
  product, position, total, canEdit, canToggle, busy,
  onPatch, onActivateAndNext, onSkip, onExit, onOpenFullEdit,
}: Props) {
  const [spec, setSpec] = useState<PriceField>(() => primaryPriceField(product));
  const blocking = blockingIssues(product).filter(i => i !== '已下架');
  const notice = noticeIssues(product);
  const isLast = position >= total;

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/30 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="待关注逐款处理">
      <div className="bg-white w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl shadow-2xl">
        {/* 头部：进度 */}
        <div className="flex items-center gap-3 px-5 py-4 border-b" style={{ borderColor: adminTokens.border }}>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold" style={{ color: adminTokens.text }}>
              待关注处理 · 第 {position} / {total} 款
            </p>
            <div className="h-1.5 mt-2 rounded-full overflow-hidden" style={{ backgroundColor: adminTokens.cream }}>
              <div className="h-full rounded-full transition-all" style={{ width: `${(position / Math.max(total, 1)) * 100}%`, backgroundColor: adminTokens.amber }} />
            </div>
          </div>
          <button onClick={onExit} aria-label="退出队列" className="p-2 rounded-lg hover:bg-[#faf7f2]" style={{ color: adminTokens.muted }}>
            <X size={18} />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          {/* 商品与问题 */}
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-lg overflow-hidden flex-shrink-0" style={{ backgroundColor: adminTokens.cream }}>
              {product.image_url
                ? <img src={product.image_url.includes('placeholder-generic') && product.code ? `/product-images/${product.code}.svg` : product.image_url} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                : <div className="w-full h-full flex items-center justify-center" style={{ color: adminTokens.muted }}><Package size={22} /></div>}
            </div>
            <div className="min-w-0">
              <p className="font-medium truncate" style={{ color: adminTokens.text }}>{product.display_name || product.name_cn}</p>
              <p className="text-xs" style={{ color: adminTokens.muted }}>{product.code || '无编码'} · {product.is_active ? '在售' : '已下架'}</p>
              <div className="flex gap-1.5 mt-1.5 flex-wrap">
                {blocking.map(i => (
                  <span key={i} className="text-[11px] px-1.5 py-0.5 rounded" style={{ backgroundColor: adminTokens.cream, color: adminTokens.warning, border: `1px solid ${adminTokens.border}` }}>{i}</span>
                ))}
                {notice.map(i => (
                  <span key={i} className="text-[11px] px-1.5 py-0.5 rounded" style={{ color: adminTokens.muted, border: `1px dashed ${adminTokens.border}` }}>{i}（提示）</span>
                ))}
                {blocking.length === 0 && (
                  <span className="text-[11px] px-1.5 py-0.5 rounded inline-flex items-center gap-1" style={{ color: adminTokens.success }}>
                    <CheckCircle2 size={12} /> 阻断问题已清，可上架
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 修复字段：点改即存 */}
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <span className="w-16 flex-shrink-0" style={{ color: adminTokens.muted }}>价格</span>
              <select
                value={spec}
                onChange={e => setSpec(e.target.value as PriceField)}
                aria-label="选择规格"
                className="px-2 py-1.5 rounded-md border text-sm bg-white"
                style={{ borderColor: adminTokens.border, color: adminTokens.text }}
              >
                {PRICE_FIELDS.map(f => (
                  <option key={f} value={f}>
                    {PRICE_FIELD_LABELS[f]}{Number(product[f]) > 0 ? ` ¥${product[f]}` : '（未填）'}
                  </option>
                ))}
              </select>
              <InlineNumber
                key={spec}
                value={Number(product[spec]) > 0 ? Number(product[spec]) : null}
                prefix="¥"
                disabled={!canEdit}
                ariaLabel={`${product.name_cn} ${PRICE_FIELD_LABELS[spec]} 价格`}
                emptyLabel="缺价 · 点此填"
                onSave={next => onPatch(product, { [spec]: next } as Partial<Product>, `改价 ${PRICE_FIELD_LABELS[spec]} ¥${product[spec] ?? '—'} → ¥${next}`)}
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="w-16 flex-shrink-0" style={{ color: adminTokens.muted }}>现货库存</span>
              <InlineNumber
                value={Number(product.stock_quantity ?? 0)}
                suffix="件"
                allowZero
                integer
                zeroDanger
                disabled={!canEdit}
                ariaLabel={`${product.name_cn} 现货库存件数`}
                onSave={next => onPatch(product, { stock_quantity: next }, `库存 ${product.stock_quantity ?? 0} → ${next} 件`)}
              />
              <span className="text-xs" style={{ color: adminTokens.muted }}>
                ml 库存 {Number(product.remaining_ml ?? 0)}ml（流水口径，编辑页维护）
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-16 flex-shrink-0" style={{ color: adminTokens.muted }}>英文名</span>
              <InlineText
                value={product.name_en}
                disabled={!canEdit}
                ariaLabel={`${product.name_cn} 英文名`}
                emptyLabel="缺英文名 · 点此填"
                placeholder="English name"
                onSave={next => onPatch(product, { name_en: next || null }, '补英文名')}
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="w-16 flex-shrink-0" style={{ color: adminTokens.muted }}>编码</span>
              <InlineText
                value={product.code}
                disabled={!canEdit}
                ariaLabel={`${product.name_cn} 编码`}
                emptyLabel="缺编码 · 点此填"
                placeholder="如 Y-M-048"
                onSave={next => onPatch(product, { code: next || null }, '补编码')}
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="w-16 flex-shrink-0" style={{ color: adminTokens.muted }}>主图</span>
              <InlineText
                value={product.image_url}
                disabled={!canEdit}
                ariaLabel={`${product.name_cn} 主图地址`}
                emptyLabel="缺图 · 点此填图片地址"
                placeholder="图片 URL（上传请走完整编辑）"
                onSave={next => onPatch(product, { image_url: next || null }, '补主图')}
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="w-16 flex-shrink-0" style={{ color: adminTokens.muted }}>备注</span>
              <InlineText
                value={product.admin_note}
                disabled={!canEdit}
                mutedEmpty
                maxLength={500}
                ariaLabel={`${product.name_cn} 内部备注`}
                emptyLabel="+备注"
                placeholder="内部备注（仅后台可见）"
                onSave={next => onPatch(product, { admin_note: next || null }, '改备注')}
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="w-16 flex-shrink-0" style={{ color: adminTokens.muted }}>状态</span>
              <button
                type="button"
                disabled={!canToggle || busy}
                onClick={() => void onPatch(product, { is_active: !product.is_active }, product.is_active ? '下架' : '上架')}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-sm disabled:opacity-50"
                style={{ color: product.is_active ? adminTokens.success : adminTokens.muted }}
                aria-label={product.is_active ? `下架 ${product.name_cn}` : `上架 ${product.name_cn}`}
              >
                {product.is_active ? <ToggleRight size={22} /> : <ToggleLeft size={22} />}
                {product.is_active ? '在售' : '已下架'}
              </button>
              <button
                type="button"
                onClick={() => onOpenFullEdit(product)}
                className="ml-auto text-xs underline underline-offset-2"
                style={{ color: adminTokens.muted }}
              >
                完整编辑（规格/图片上传）
              </button>
            </div>
          </div>

          {blocking.length > 0 && (
            <p className="text-xs" style={{ color: adminTokens.warning }}>
              还有阻断问题（{blocking.join('、')}），建议补齐再上架；也可以先跳过，之后再处理。
            </p>
          )}
        </div>

        {/* 底部动作 */}
        <div className="flex items-center gap-2 px-5 py-4 border-t" style={{ borderColor: adminTokens.border }}>
          <button
            onClick={onSkip}
            disabled={busy}
            className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl text-sm disabled:opacity-50"
            style={{ backgroundColor: adminTokens.cream, color: adminTokens.muted }}
          >
            <SkipForward size={15} /> 跳过
          </button>
          <button
            onClick={onActivateAndNext}
            disabled={busy || (!canToggle && !product.is_active)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-50"
            style={{ backgroundColor: adminTokens.ink }}
          >
            {product.is_active ? (isLast ? '完成' : '下一款') : (isLast ? '上架并完成' : '上架并下一款')}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

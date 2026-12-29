import React, { useEffect, useRef, useState } from 'react';
import { X, ShoppingBag, CheckCircle2, Minus, Plus, ChevronDown, MapPin, Share2, Check, Heart } from 'lucide-react';
import { ProductItem } from '../types';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../hooks/useWishlist';
import { getSaleMode, getStock } from '../data/commerce';
import { useStockVersion } from '../data/stockConfig';
import { useLang, t } from '../lib/useLang';
import { originEn } from '../lib/originEn';
import { useProductCopy } from '../data/productCopy';
import { ALL_PRODUCTS } from '../data/catalogData';
import { ProductJsonLd } from './ProductJsonLd';
import { useCurrency, formatPrice } from '../lib/useCurrency';
import { BrandStoryEntry } from './BrandStoryEntry';

/**
 * 产品详情 V2（2026-12-17 全量上线：224 款目录产品 + 严选好物共用骨架）
 * 「一页小展览」：沉浸首屏 → 定调 → 信息三格 → Alice 日记 → Eric 寻香记
 * → 使用仪式 → 手风琴（详情/配方/禁忌/档案/运输）→ 相关作品 → 粘性购买栏。
 * 手机优先，lg 分栏；无横向滑动、无溢出，信息只出现一次（展开/折叠分层）。
 * 3D 倾斜 + 金色光泽仅主推（本月严选名单内目录产品与 YX- 好物），
 * 普通产品静态图，保速度。单方无大轮播；礼盒/好物多视图在严选页切换。
 * 文案：中文定稿 productZhFull / 英文定稿 productEnFull（同构六模块，无医疗宣称）。
 * 购买逻辑与旧 ProductDetailModal 完全一致（规格/价格串/addToCart/库存/waitlist）。
 */

export const V2_STYLE = `
@keyframes unioV2Up{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
.unio-v2-up{animation:unioV2Up .8s ease both}
.unio-v2-up2{animation:unioV2Up .8s .15s ease both}
.unio-v2-up3{animation:unioV2Up .8s .3s ease both}
@media (prefers-reduced-motion: reduce){.unio-v2-up,.unio-v2-up2,.unio-v2-up3{animation:none}}
`;

export function Tagline({ text }: { text: string }) {
  if (!text) return null;
  return (
    <div className="flex items-center gap-4 px-6 sm:px-10 lg:px-12 py-8 lg:py-10">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#D4AF37]" />
      <p className="font-serif text-lg sm:text-2xl text-center text-[#1A2E1A] leading-relaxed max-w-md break-words">{text}</p>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#D4AF37]" />
    </div>
  );
}

export function InfoTrio({ items }: { items: { label: string; value: string }[] }) {
  const list = items.filter((i) => i.value).slice(0, 3);
  if (!list.length) return null;
  return (
    <div className="px-6 sm:px-10 lg:px-12 pb-8">
      <div className="grid grid-cols-3 divide-x divide-[#D4AF37]/40 rounded-2xl border border-[#D4AF37]/40 bg-white/60 py-4">
        {list.map((i) => (
          <div key={i.label} className="px-3 text-center min-w-0">
            <p className="text-[11px] tracking-[0.25em] text-[#7A6C55] uppercase font-mono">{i.label}</p>
            <p className="font-serif font-bold text-sm sm:text-base text-[#1A2E1A] mt-1 leading-snug break-words">{i.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AliceCard({ text, lang }: { text: string; lang: string }) {
  if (!text) return null;
  return (
    <div className="px-4 sm:px-10 lg:px-12 pb-8">
      <div className="rounded-[1.75rem] bg-[#F5EFE3] border border-[#D4AF37]/50 px-6 sm:px-10 py-8 shadow-inner">
        <p className="text-[11px] tracking-[0.4em] text-[#7A6C55] font-mono uppercase text-center">
          {lang === 'en' ? "Alice's Diary" : 'Alice 芳疗日记'}
        </p>
        <p className="font-serif text-base sm:text-[17px] leading-[2.0] text-[#2D2D2A] mt-5 whitespace-pre-line break-words first-letter:float-left first-letter:font-serif first-letter:text-5xl first-letter:leading-[0.9] first-letter:pr-2 first-letter:pt-1 first-letter:text-[#1A2E1A]">
          {text}
        </p>
        <p className="text-right font-serif italic text-sm text-[#7A6C55] mt-5">
          — {lang === 'en' ? 'Alice · Chengdu' : 'Alice · 成都'}
        </p>
      </div>
    </div>
  );
}

export function EricNote({ text, origin, lang }: { text: string; origin?: string; lang: string }) {
  if (!text) return null;
  return (
    <div className="px-6 sm:px-10 lg:px-12 pb-8">
      <div className="border-l-2 border-[#D4AF37] pl-4">
        <p className="text-[11px] tracking-[0.35em] text-[#7A6C55] font-mono uppercase flex items-center gap-1.5 flex-wrap">
          <MapPin className="w-3 h-3 shrink-0" />
          {lang === 'en' ? "Eric's Sourcing Notes" : 'Eric 寻香记'}{origin ? ` · ${origin}` : ''}
        </p>
        <p className="text-sm leading-[1.85] text-[#2D2D2A]/80 mt-2 whitespace-pre-line break-words">{text}</p>
      </div>
    </div>
  );
}

export function RitualSteps({ text, lang }: { text: string; lang: string }) {
  if (!text) return null;
  // 按分号/句号拆步，全部呈现不截断（信息不丢失）；单段长文整段呈现
  let steps = text.split(/[；;]/).map((s) => s.trim()).filter(Boolean);
  // 无分号的整段（如严选礼盒）：按句号拆步，避免单卡挤在 1/3 宽里逐字断行
  if (steps.length < 2) {
    const bySentence = text.split(/(?<=[。！？.!?])\s*/).map((s) => s.trim()).filter((s) => s.length > 3);
    steps = bySentence.length >= 2 ? bySentence : [text.trim()];
  }
  const numerals = ['一', '二', '三', '四', '五', '六', '七', '八'];
  return (
    <div className="pb-8">
      <p className="px-6 sm:px-10 lg:px-12 text-[11px] tracking-[0.35em] text-[#7A6C55] font-mono uppercase">
        {lang === 'en' ? 'The Ritual · How to Use' : '使用仪式'}
      </p>
      <div className={`grid grid-cols-1 gap-3 px-6 sm:px-10 lg:px-12 pt-4 pb-2 ${steps.length === 1 ? '' : 'sm:grid-cols-2'}`}>
        {steps.map((s, i) => (
          <div key={i} className={`rounded-2xl bg-[#1A2E1A] text-[#E8E2D5] p-5 sm:p-6 min-w-0 ${steps.length > 2 && steps.length % 2 === 1 && i === steps.length - 1 ? 'sm:col-span-2' : ''} ${steps.length === 1 ? 'sm:flex sm:items-start sm:gap-5' : ''}`}>
            <p className="font-serif text-3xl text-[#D4AF37]">{lang === 'en' ? i + 1 : numerals[i] || i + 1}</p>
            <p className={`text-sm leading-[1.85] break-words ${steps.length === 1 ? 'mt-2 sm:mt-1.5 max-w-[34em]' : 'mt-2'}`}>{s}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Accordion({ items }: { items: { title: string; body: string }[] }) {
  const [open, setOpen] = useState<Set<number>>(new Set([0]));
  const list = items.filter((i) => i.body);
  if (!list.length) return null;
  return (
    <div className="px-6 sm:px-10 lg:px-12 pb-10 space-y-2">
      {list.map((it, i) => (
        <div key={it.title} className="rounded-2xl border border-[#8C7E6A]/25 bg-white/70 overflow-hidden">
          <button
            onClick={() => setOpen((prev) => { const n = new Set(prev); if (n.has(i)) n.delete(i); else n.add(i); return n; })}
            className="w-full min-h-[48px] px-5 flex items-center justify-between text-left gap-3"
            aria-expanded={open.has(i)}
          >
            <span className="font-serif font-bold text-sm text-[#1A2E1A]">{it.title}</span>
            <ChevronDown className={`w-4 h-4 shrink-0 text-[#7A6C55] transition-transform ${open.has(i) ? 'rotate-180' : ''}`} />
          </button>
          {open.has(i) && (
            <p className="px-5 pb-5 text-sm leading-[1.85] text-[#2D2D2A]/85 whitespace-pre-line break-words">{it.body}</p>
          )}
        </div>
      ))}
    </div>
  );
}

export interface DetailShellProps {
  image: string;
  imageAlt: string;
  eyebrow: string;
  title: string;
  subtitle?: string;
  priceText: string;
  badge?: string;
  /** 主推（本月严选 / YX- 好物）：墨绿金边 + 3D 倾斜 + 金色光泽；普通产品静态呈现 */
  featured?: boolean;
  /** @deprecated 旧名，等同 featured */
  curated?: boolean;
  /** 首屏右上操作（分享/心愿单等），关闭按钮左侧 */
  actions?: React.ReactNode;
  /** 变化时滚动回顶部（相关作品切换） */
  resetKey?: string;
  onClose: () => void;
  buyBar: React.ReactNode;
  children: React.ReactNode;
}

export function DetailShell({ image, imageAlt, eyebrow, title, subtitle, priceText, badge, featured, curated, actions, resetKey, onClose, buyBar, children }: DetailShellProps) {
  const isFeatured = featured ?? curated ?? false;
  const [tilt, setTilt] = useState({ x: 0.5, y: 0.5, on: false });
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    setTilt({ x: 0.5, y: 0.5, on: false });
  }, [resetKey]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const onTilt = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isFeatured || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    setTilt({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, on: true });
  };

  return (
    <div className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-6 lg:p-8" onClick={onClose}>
      <style>{V2_STYLE}</style>
      <div
        ref={scrollRef}
        className={`relative bg-[#F9F7F2] w-full max-w-3xl lg:max-w-6xl max-h-[94dvh] lg:max-h-[calc(100dvh-4rem)] overflow-y-auto overflow-x-hidden rounded-t-[2rem] sm:rounded-[2rem] ${isFeatured ? 'ring-2 ring-[#D4AF37] shadow-[0_0_0_6px_#1A2E1A]' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 z-30 w-11 h-11 rounded-full bg-black/35 backdrop-blur text-white flex items-center justify-center hover:bg-black/55"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="lg:flex">
          {/* 沉浸首屏：单图无轮播，object-cover 不拉伸；主推才有 3D 倾斜/光泽 */}
          <div
            className="relative aspect-[4/5] sm:aspect-[3/4] max-h-[72dvh] w-full overflow-hidden lg:aspect-auto lg:max-h-none lg:w-[40%] lg:shrink-0 lg:h-[calc(100dvh-4rem)] lg:sticky lg:top-0 touch-pan-y bg-[#1A2E1A]"
            style={isFeatured ? { perspective: '900px' } : undefined}
            onPointerMove={isFeatured ? onTilt : undefined}
            onPointerLeave={isFeatured ? () => setTilt({ x: 0.5, y: 0.5, on: false }) : undefined}
          >
            <img loading="lazy" decoding="async"
              src={image}
              alt={imageAlt}
              className="absolute inset-0 w-full h-full object-cover object-center will-change-transform"
              style={isFeatured ? {
                transform: tilt.on
                  ? `scale(1.12) rotateY(${(tilt.x - 0.5) * 7}deg) rotateX(${(0.5 - tilt.y) * 7}deg) translate(${(0.5 - tilt.x) * 14}px, ${(0.5 - tilt.y) * 14}px)`
                  : 'scale(1.08)',
                transition: tilt.on ? 'transform 120ms ease-out' : 'transform 700ms cubic-bezier(.22,1,.36,1)',
              } : undefined}
              onError={(e) => { const el = e.currentTarget; if (!el.src.includes('product-placeholder')) el.src = '/product-placeholder.svg'; }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#101a10]/95 via-[#1A2E1A]/25 to-transparent" />
            {isFeatured && (
              <div
                className="absolute inset-0 pointer-events-none transition-opacity duration-500"
                style={{
                  opacity: tilt.on ? 1 : 0,
                  background: `radial-gradient(circle at ${tilt.x * 100}% ${tilt.y * 100}%, rgba(233,207,143,0.28), transparent 55%)`,
                }}
              />
            )}
            {badge && (
              <span className="absolute top-4 left-4 z-20 px-3 py-1.5 rounded-full bg-[#1A2E1A]/90 border border-[#D4AF37] text-[#D4AF37] text-[11px] font-mono tracking-widest">
                {badge}
              </span>
            )}
            {actions && (
              <div className="absolute top-4 right-[4.25rem] lg:right-4 z-20 flex items-center gap-2">{actions}</div>
            )}
            <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 lg:p-10 text-[#F6F2EB]">
              <p className="unio-v2-up text-[11px] tracking-[0.4em] text-[#D4AF37] font-mono uppercase break-words">{eyebrow}</p>
              <h3 className="unio-v2-up2 font-serif text-[32px] sm:text-[40px] lg:text-[44px] font-bold leading-[1.15] tracking-wide mt-2 break-words">{title}</h3>
              {subtitle && <p className="unio-v2-up3 text-sm italic text-[#E8E2D5]/85 mt-1.5 break-words">{subtitle}</p>}
              <p className="unio-v2-up3 font-mono font-bold text-[22px] text-[#E9CF8F] mt-3">{priceText}</p>
            </div>
          </div>
          {/* 内容列：桌面端购买栏只占右栏，绝不横跨遮住左图标题 */}
          <div className="flex-1 min-w-0 pt-2 flex flex-col">
            <div className="flex-1">{children}</div>
            <div className="hidden lg:block sticky bottom-0 z-20 bg-[#F9F7F2]/95 backdrop-blur border-t border-[#D4AF37]/40 px-12 pt-4 pb-5">
              {buyBar}
            </div>
          </div>
        </div>
        {/* 粘性购买栏（手机/Pad 全宽；桌面见右栏内） */}
        <div className="lg:hidden sticky bottom-0 z-20 bg-[#F9F7F2]/95 backdrop-blur border-t border-[#D4AF37]/40 px-4 sm:px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {buyBar}
        </div>
      </div>
    </div>
  );
}

interface ProductDetailV2Props {
  product: ProductItem | null;
  /** 本月严选名单内：金边 + 3D 倾斜/光泽 + 主推徽章 */
  featured?: boolean;
  onClose: () => void;
  onAddToCustomBlend?: (product: ProductItem) => void;
  onSelectProduct?: (product: ProductItem) => void;
  onOpenCart?: () => void;
}

const SERIES_LABEL: Record<string, { zh: string; en: string }> = {
  yuan: { zh: '元 · 单方', en: 'Pure · Single' },
  he: { zh: '合 · 复方', en: 'Harmony · Blend' },
  sheng: { zh: '生 · 纯露', en: 'Life · Hydrosol' },
  jing: { zh: '香 · 空间与器物', en: 'Scent · Space & Objects' },
};

/**
 * 文案缺口别名：Y-T-083 广藿香油与 Y-T-082 为同款广藿香（图亦共用），
 * 定稿文案写在 Y-T-082 名下；待 Eric 定夺两码去留前，详情借用同款文案，
 * 名称/价格/库存仍用产品自身数据。
 */
const COPY_ALIAS: Record<string, string> = { 'Y-T-083': 'Y-T-082' };


export const ProductDetailV2: React.FC<ProductDetailV2Props> = ({ product, featured, onClose, onSelectProduct, onOpenCart }) => {
  const lang = useLang();
  const currency = useCurrency();
  useStockVersion(); // 后台库存覆盖到达后重渲染
  const { addToCart } = useCart();
  const { toggleWishlist, isWishlisted } = useWishlist();
  const [selectedPriceIdx, setSelectedPriceIdx] = useState(0);
  const [buyQty, setBuyQty] = useState(1);
  const [addedToast, setAddedToast] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  useEffect(() => { setSelectedPriceIdx(0); setBuyQty(1); setAddedToast(false); setShareCopied(false); }, [product]);
  const isEn = lang === 'en';
  const copyCode = product ? COPY_ALIAS[product.code] || product.code : null;
  const copy = useProductCopy(isEn ? 'en' : 'zh', copyCode);

  if (!product) return null;
  const priceStr = product.prices[selectedPriceIdx] || product.prices[0] || '';
  const stock = getStock(product.code);
  const direct = getSaleMode(product.code) === 'direct';
  const seriesLabel = isEn ? SERIES_LABEL[product.series]?.en : SERIES_LABEL[product.series]?.zh;
  const originText = isEn ? originEn(product.origin) : product.origin;

  const add = () => addToCart({ code: product.code, cn: product.cn, en: product.en, price: priceStr, qty: buyQty, image: product.image });

  // 分享直达链接（与旧详情一致：系统分享优先，不支持则复制）
  const handleShare = async () => {
    const url = `${window.location.origin}${window.location.pathname}#/collection?product=${product.code}`;
    const title = isEn ? `${product.en} · UNIO AROMA` : `${product.cn} · UNIO 元香`;
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      throw new Error('no-share');
    } catch (e: any) {
      if (e?.name === 'AbortError') return;
      try { await navigator.clipboard.writeText(url); } catch { /* noop */ }
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    }
  };

  const trio = [
    { label: t(lang, '产地', 'Origin'), value: originText },
    { label: t(lang, '系列', 'Series'), value: seriesLabel || '' },
    { label: t(lang, '编号', 'Work No.'), value: product.code },
  ];

  // 相关作品：同系列优先同子组，网格呈现（无横向滑动），点击切换详情
  const related = onSelectProduct
    ? ALL_PRODUCTS
        .filter((p) => p.code !== product.code && p.series === product.series)
        .map((p, i) => ({
          p,
          score:
            Number(p.subgroup === product.subgroup) * 4 +
            Number(!!p.image && !p.image.includes('placeholder')) * 2 +
            Number(getStock(p.code) > 0) -
            ((i + (product.no || 0) * 7) % 13) * 0.01, // 按当前产品轮换，避免永远同 4 款
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 4)
        .map((x) => x.p)
    : [];

  // 复方构成（中文定稿数据；英文详情文案已述构成，不重复且避免中文残留）
  const blendBody = !isEn && product.series === 'he' && product.blendFormula?.length
    ? product.blendFormula
        .map((f) => `· ${f.ingredient}${f.note ? `（${f.note}）` : ''}${f.ratio ? ` ${f.ratio}` : ''}${f.origin ? ` · ${f.origin}` : ''}${f.role ? `\n  ${f.role}` : ''}`)
        .join('\n')
    : '';

  const dossier = [
    `${t(lang, '编号', 'Work No.')}: ${product.code}`,
    product.latinName ? `${t(lang, '拉丁名', 'Latin')}: ${product.latinName}` : '',
    !isEn && product.botanicalFamily ? `植物科属: ${product.botanicalFamily}` : '',
    !isEn && product.plantPart ? `利用部位: ${product.plantPart}` : '',
    !isEn && product.extractionMethod ? `萃取方式: ${product.extractionMethod}` : '',
    `${t(lang, '产地', 'Origin')}: ${originText}`,
    `${t(lang, '系列', 'Series')}: ${seriesLabel || ''}`,
    `${t(lang, '规格', 'Sizes')}: ${product.prices.map((p) => formatPrice(p, currency)).join(' / ')}`,
    !isEn && product.storageInfo ? `储存: ${product.storageInfo}` : '',
    `${t(lang, '库存', 'Stock')}: ${stock > 0 ? stock : t(lang, '到货提醒登记中', 'Waitlist open')}`,
  ].filter(Boolean).join('\n');

  const buyBar = (
    <div className="space-y-2">
      {product.prices.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {product.prices.map((price, i) => (
            <button
              key={i}
              onClick={() => setSelectedPriceIdx(i)}
              className={`min-h-[44px] px-4 rounded-full border text-sm font-mono font-bold transition-all ${
                selectedPriceIdx === i
                  ? 'bg-[#1A2E1A] text-[#F6F2EB] border-[#1A2E1A]'
                  : 'bg-white border-[#8C7E6A]/40 text-[#2D2D2A] hover:border-[#D4AF37]'
              }`}
            >
              {formatPrice(price, currency)}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={() => setBuyQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity" className="w-11 h-12 rounded-full bg-white border border-[#8C7E6A]/30 flex items-center justify-center">
            <Minus className="w-4 h-4" />
          </button>
          <span className="w-7 text-center font-mono font-bold">{buyQty}</span>
          <button onClick={() => setBuyQty((q) => Math.min(99, q + 1))} aria-label="Increase quantity" className="w-11 h-12 rounded-full bg-white border border-[#8C7E6A]/30 flex items-center justify-center">
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <button
          onClick={() => { add(); setAddedToast(true); setTimeout(() => setAddedToast(false), 1800); }}
          className={`flex-1 min-w-0 min-h-[48px] px-2 rounded-full text-sm font-semibold flex items-center justify-center gap-2 border transition-all ${
            addedToast ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-[#1A2E1A] border-[#1A2E1A]/50 hover:border-[#D4AF37]'
          }`}
        >
          {addedToast ? <><CheckCircle2 className="w-4 h-4 shrink-0" /> {t(lang, '已加入购物车', 'Added')}</> : <><ShoppingBag className="w-4 h-4 shrink-0" /> {t(lang, '加入购物车', 'Add to Cart')}</>}
        </button>
        <button
          onClick={() => { add(); onClose(); onOpenCart && onOpenCart(); }}
          className="flex-1 min-w-0 min-h-[48px] px-2 rounded-full bg-[#D75437] text-white text-sm font-bold hover:bg-[#c4452a] transition-colors"
        >
          {direct ? t(lang, '立即购买', 'Buy Now') : t(lang, '到货提醒', 'Notify Me')}
        </button>
      </div>
      <p className="text-[11px] text-[#7A6C55] text-center leading-relaxed">
        {stock > 0
          ? t(lang, `现货 ${stock} 件 · 满 $49 包邮，未满运费 $12 · 超出库存可登记到货提醒`, `In stock (${stock}) · Free shipping on orders $49+, otherwise $12 · Extra quantity can join the waitlist`)
          : t(lang, '暂时无货：加入购物车登记到货提醒，补货后第一时间联系您', 'Out of stock: add to cart to join the waitlist')}
      </p>
    </div>
  );

  const actions = (
    <>
      <button
        onClick={handleShare}
        aria-label={t(lang, '分享这款作品的直达链接', 'Share a direct link to this work')}
        title={shareCopied ? t(lang, '链接已复制', 'Link copied') : t(lang, '分享', 'Share')}
        className="w-11 h-11 rounded-full bg-black/35 backdrop-blur text-white flex items-center justify-center hover:bg-black/55"
      >
        {shareCopied ? <Check className="w-5 h-5" /> : <Share2 className="w-5 h-5" />}
      </button>
      <button
        onClick={() => toggleWishlist(product.code)}
        aria-label={isWishlisted(product.code) ? t(lang, '从心愿单移出', 'Remove from wishlist') : t(lang, '加入我的心愿单', 'Add to wishlist')}
        className="w-11 h-11 rounded-full bg-black/35 backdrop-blur text-white flex items-center justify-center hover:bg-black/55"
      >
        <Heart className={`w-5 h-5 ${isWishlisted(product.code) ? 'fill-[#D75437] text-[#D75437]' : ''}`} />
      </button>
    </>
  );

  return (
    <>
      <ProductJsonLd product={product} />
      <DetailShell
        featured={featured}
        resetKey={product.code}
        image={product.image}
        imageAlt={isEn ? product.en : product.cn}
        eyebrow={seriesLabel || ''}
        title={isEn ? product.en : product.cn}
        subtitle={[isEn ? null : product.en, product.latinName].filter(Boolean).join(' · ')}
        priceText={formatPrice(priceStr, currency)}
        badge={featured ? t(lang, '本月主推', 'Monthly Pick') : undefined}
        actions={actions}
        onClose={onClose}
        buyBar={buyBar}
      >
        <Tagline text={copy?.intro || (isEn ? '' : product.shortDesc)} />
        <InfoTrio items={trio} />
        <AliceCard lang={lang} text={copy?.alice || ''} />
        <EricNote lang={lang} origin={originText} text={copy?.eric || ''} />
        <RitualSteps lang={lang} text={copy?.usage || ''} />
        <Accordion
          items={[
            { title: t(lang, '关于这件作品', 'About This Work'), body: copy?.detail || '' },
            { title: t(lang, '配方构成', 'Blend Composition'), body: blendBody },
            { title: t(lang, '禁忌与注意', 'Cautions'), body: copy?.cautions || '' },
            { title: t(lang, '产品档案', 'Product Dossier'), body: dossier },
            {
              title: t(lang, '包装与运输', 'Packaging & Shipping'),
              body: t(lang, '中国发货，处理 2–3 个工作日，国际配送 7–12 个工作日，单号可查。满 $49 包邮，未满运费 $12；付款后缺货全额退款；如产生进口关税由买家承担；破损拍照联系我们补发或退款。',
                'Ships from China: 2–3 business days processing, 7–12 business days delivery, fully tracked. Free shipping on orders $49+, otherwise $12. Full refund if out of stock after payment. Import duties/taxes, if any, are the buyer’s responsibility. Broken on arrival? Send a photo and we replace or refund.'),
            },
          ]}
        />
        {related.length > 0 && (
          <div className="px-6 sm:px-10 lg:px-12 pb-10">
            <p className="text-[11px] tracking-[0.35em] text-[#7A6C55] font-mono uppercase">
              {t(lang, '同系列作品', 'More From This Series')}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
              {related.map((p) => (
                <button
                  key={p.code}
                  onClick={() => onSelectProduct && onSelectProduct(p)}
                  className="text-left rounded-2xl border border-[#8C7E6A]/25 bg-white/70 overflow-hidden hover:border-[#D4AF37] transition-colors min-w-0"
                >
                  <span className="block aspect-square bg-[#F5F1E8] overflow-hidden">
                    <img
                      loading="lazy"
                      src={p.image}
                      alt={isEn ? p.en : p.cn}
                      className="w-full h-full object-cover"
                      onError={(e) => { const el = e.currentTarget; if (!el.src.includes('product-placeholder')) el.src = '/product-placeholder.svg'; }}
                    />
                  </span>
                  <span className="block px-3 py-2.5">
                    <span className="block font-serif font-bold text-[13px] leading-snug text-[#1A2E1A] break-words">{isEn ? p.en : p.cn}</span>
                    <span className="block font-mono text-xs text-[#D75437] font-bold mt-1">{formatPrice(p.prices[0] || '', currency)}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="px-6 sm:px-10 lg:px-12 pb-12">
          <BrandStoryEntry context="detail" onBeforeNavigate={onClose} />
        </div>
      </DetailShell>
    </>
  );
};

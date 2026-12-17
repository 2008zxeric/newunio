import React, { useEffect, useState} from 'react';
import { X, ShoppingBag, CheckCircle2, Minus, Plus, ChevronDown, MapPin} from 'lucide-react';
import { ProductItem} from '../types';
import { useCart} from '../context/CartContext';
import { getSaleMode, getStock} from '../data/commerce';
import { useStockVersion} from '../data/stockConfig';
import { useLang, t} from '../lib/useLang';
import { PRODUCT_EN_FULL} from '../data/productEnFull';
import { useCurrency, formatPrice} from '../lib/useCurrency';

/**
* 产品详情 V2（一期样板，2026-12-17）
* 「一页小展览」骨架：沉浸首屏 → 定调 → 香气卡 → Alice 日记 → Eric 寻香记
* → 使用仪式 → 手风琴 → 粘性购买栏。手机优先，lg 分栏。
* 购买逻辑与旧 ProductDetailModal 完全一致（规格/价格串/addToCart/库存/waitlist）。
*/

export const V2_STYLE = `
@keyframes unioV2Ken{from{transform:scale(1.02)}to{transform:scale(1.12) translate(-1%,1%)}}
.unio-v2-ken{animation:unioV2Ken 7s ease-out both}
@keyframes unioV2Up{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
.unio-v2-up{animation:unioV2Up.8s ease both}
.unio-v2-up2{animation:unioV2Up.8s.15s ease both}
.unio-v2-up3{animation:unioV2Up.8s.3s ease both}
@media (prefers-reduced-motion: reduce){.unio-v2-ken,.unio-v2-up,.unio-v2-up2,.unio-v2-up3{animation:none}}
`;

export function Tagline({ text}: { text: string}) {
if (!text) return null;
return (
<div className="flex items-center gap-4 px-6 sm:px-10 py-8">
<span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#D4AF37]" />
<p className="font-serif text-lg sm:text-2xl text-center text-[#1A2E1A] leading-relaxed max-w-md">{text}</p>
<span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#D4AF37]" />
</div>
);
}

export function InfoTrio({ items}: { items: { label: string; value: string}[]}) {
const list = items.filter((i) => i.value).slice(0, 3);
if (!list.length) return null;
return (
<div className="px-6 sm:px-10 pb-8">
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

export function AliceCard({ text, lang}: { text: string; lang: string}) {
if (!text) return null;
return (
<div className="px-4 sm:px-10 pb-8">
<div className="rounded-[1.75rem] bg-[#F5EFE3] border border-[#D4AF37]/50 px-6 sm:px-10 py-8 shadow-inner">
<p className="text-[11px] tracking-[0.4em] text-[#7A6C55] font-mono uppercase text-center">
{lang === 'en'? "Alice's Diary": 'Alice 芳疗日记'}
</p>
<p className="font-serif text-base sm:text-[17px] leading-[2.0] text-[#2D2D2A] mt-5 whitespace-pre-line first-letter:float-left first-letter:font-serif first-letter:text-5xl first-letter:leading-[0.9] first-letter:pr-2 first-letter:pt-1 first-letter:text-[#1A2E1A]">
{text}
</p>
<p className="text-right font-serif italic text-sm text-[#7A6C55] mt-5">
— {lang === 'en'? 'Alice · Chengdu': 'Alice · 成都'}
</p>
</div>
</div>
);
}

export function EricNote({ text, origin, lang}: { text: string; origin?: string; lang: string}) {
if (!text) return null;
return (
<div className="px-6 sm:px-10 pb-8">
<div className="border-l-2 border-[#D4AF37] pl-4">
<p className="text-[11px] tracking-[0.35em] text-[#7A6C55] font-mono uppercase flex items-center gap-1.5">
<MapPin className="w-3 h-3" />
{lang === 'en'? "Eric's Sourcing Notes": 'Eric 寻香记'}{origin? ` · ${origin}`: ''}
</p>
<p className="text-sm leading-[1.85] text-[#2D2D2A]/80 mt-2 whitespace-pre-line">{text}</p>
</div>
</div>
);
}

export function RitualSteps({ text, lang}: { text: string; lang: string}) {
if (!text) return null;
const parts = text.split(/(?<=[。；;.])\s*/).map((s) => s.trim()).filter(Boolean);
const steps = parts.length >= 2? parts.slice(0, 3): [text];
return (
<div className="pb-8">
<p className="px-6 sm:px-10 text-[11px] tracking-[0.35em] text-[#7A6C55] font-mono uppercase">
{lang === 'en'? 'The Ritual · How to Use': '使用仪式'}
</p>
<div className="grid grid-cols-1 sm:grid-cols-3 gap-3 px-6 sm:px-10 pt-4 pb-2">
{steps.map((s, i) => (
<div key={i} className="rounded-2xl bg-[#1A2E1A] text-[#E8E2D5] p-5 min-h-[120px]">
<p className="font-serif text-3xl text-[#D4AF37]">{['一', '二', '三'][i] || i + 1}</p>
<p className="text-sm leading-[1.8] mt-2">{s}</p>
</div>
))}
</div>
</div>
);
}

export function Accordion({ items}: { items: { title: string; body: string}[]}) {
const [open, setOpen] = useState<Set<number>>(new Set([0]));
const list = items.filter((i) => i.body);
if (!list.length) return null;
return (
<div className="px-6 sm:px-10 pb-10 space-y-2">
{list.map((it, i) => (
<div key={it.title} className="rounded-2xl border border-[#8C7E6A]/25 bg-white/70 overflow-hidden">
<button
onClick={() => setOpen((prev) => { const n = new Set(prev); n.has(i) ? n.delete(i) : n.add(i); return n; })}
className="w-full min-h-[48px] px-5 flex items-center justify-between text-left"
aria-expanded={open.has(i)}
>
<span className="font-serif font-bold text-sm text-[#1A2E1A]">{it.title}</span>
<ChevronDown className={`w-4 h-4 text-[#7A6C55] transition-transform ${open.has(i)? 'rotate-180': ''}`} />
</button>
{open.has(i) && (
<p className="px-5 pb-5 text-sm leading-[1.85] text-[#2D2D2A]/85 whitespace-pre-line">{it.body}</p>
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
curated?: boolean;
onClose: () => void;
buyBar: React.ReactNode;
children: React.ReactNode;
}

export function DetailShell({ image, imageAlt, eyebrow, title, subtitle, priceText, badge, curated, onClose, buyBar, children}: DetailShellProps) {
const [tilt, setTilt] = useState({ x: 0.5, y: 0.5, on: false });
const onTilt = (e: React.PointerEvent<HTMLDivElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  setTilt({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, on: true });
};
return (
<div className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-6" onClick={onClose}>
<style>{V2_STYLE}</style>
<div
className={`relative bg-[#F9F7F2] w-full max-w-3xl lg:max-w-5xl max-h-[94dvh] overflow-y-auto rounded-t-[2rem] sm:rounded-[2rem] ${curated? 'ring-2 ring-[#D4AF37] shadow-[0_0_0_6px_#1A2E1A]': ''}`}
onClick={(e) => e.stopPropagation()}
>
<button
onClick={onClose}
aria-label="Close"
className="absolute top-4 right-4 z-20 w-11 h-11 rounded-full bg-black/35 backdrop-blur text-white flex items-center justify-center hover:bg-black/55"
>
<X className="w-5 h-5" />
</button>
<div className="lg:flex">
{/* 沉浸首屏 */}
<div
className="relative aspect-[4/5] sm:aspect-[3/4] max-h-[72dvh] w-full overflow-hidden lg:aspect-auto lg:max-h-none lg:w-[42%] lg:shrink-0 lg:h-[94dvh] lg:sticky lg:top-0 touch-pan-y"
style={{ perspective: '900px' }}
onPointerMove={onTilt}
onPointerLeave={() => setTilt({ x: 0.5, y: 0.5, on: false })}
>
<img
src={image}
alt={imageAlt}
className="absolute inset-0 w-full h-full object-cover object-center will-change-transform"
style={{
  transform: tilt.on
    ? `scale(1.12) rotateY(${(tilt.x - 0.5) * 7}deg) rotateX(${(0.5 - tilt.y) * 7}deg) translate(${(0.5 - tilt.x) * 14}px, ${(0.5 - tilt.y) * 14}px)`
    : 'scale(1.08)',
  transition: tilt.on ? 'transform 120ms ease-out' : 'transform 700ms cubic-bezier(.22,1,.36,1)',
}}
onError={(e) => { const el = e.currentTarget; if (!el.src.includes('product-placeholder')) el.src = '/product-placeholder.svg';}}
/>
<div className="absolute inset-0 bg-gradient-to-t from-[#101a10]/95 via-[#1A2E1A]/25 to-transparent" />
<div
className="absolute inset-0 pointer-events-none transition-opacity duration-500"
style={{
  opacity: tilt.on ? 1 : 0,
  background: `radial-gradient(circle at ${tilt.x * 100}% ${tilt.y * 100}%, rgba(233,207,143,0.28), transparent 55%)`,
}}
/>
{badge && (
<span className="absolute top-4 left-4 px-3 py-1.5 rounded-full bg-[#1A2E1A]/90 border border-[#D4AF37] text-[#D4AF37] text-[11px] font-mono tracking-widest">
{badge}
</span>
)}
<div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 text-[#F6F2EB]">
<p className="unio-v2-up text-[11px] tracking-[0.4em] text-[#D4AF37] font-mono uppercase">{eyebrow}</p>
<h3 className="unio-v2-up2 font-serif text-[32px] sm:text-[40px] font-bold leading-[1.15] tracking-wide mt-2">{title}</h3>
{subtitle && <p className="unio-v2-up3 text-sm italic text-[#E8E2D5]/85 mt-1.5">{subtitle}</p>}
<p className="unio-v2-up3 font-mono font-bold text-[22px] text-[#E9CF8F] mt-3">{priceText}</p>
</div>
</div>
{/* 内容列 */}
<div className="flex-1 min-w-0 pt-2">{children}</div>
</div>
{/* 粘性购买栏 */}
<div className="sticky bottom-0 z-20 bg-[#F9F7F2]/95 backdrop-blur border-t border-[#D4AF37]/40 px-4 sm:px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
{buyBar}
</div>
</div>
</div>
);
}

interface ProductDetailV2Props {
product: ProductItem | null;
onClose: () => void;
onAddToCustomBlend?: (product: ProductItem) => void;
onSelectProduct?: (product: ProductItem) => void;
onOpenCart?: () => void;
}

const SERIES_LABEL: Record<string, { zh: string; en: string}> = {
yuan: { zh: '元 · 单方', en: 'Pure · Single'},
he: { zh: '合 · 复方', en: 'Harmony · Blend'},
sheng: { zh: '生 · 纯露', en: 'Life · Hydrosol'},
jing: { zh: '香 · 空间', en: 'Scent · Space'},
};

function parseZhDescription(desc: string) {
const usage = desc.match(/([\s\S]*?)(?=|$)/)?.[1]?.trim() || '';
const cautions = desc.match(/([\s\S]*)$/)?.[1]?.trim() || '';
const detail = desc.replace(/[\s\S]*$/, '').trim();
return { detail, usage, cautions};
}

export const ProductDetailV2: React.FC<ProductDetailV2Props> = ({ product, onClose, onOpenCart}) => {
const lang = useLang();
const currency = useCurrency();
useStockVersion(); // 后台库存覆盖到达后重渲染
const { addToCart} = useCart();
const [selectedPriceIdx, setSelectedPriceIdx] = useState(0);
const [buyQty, setBuyQty] = useState(1);
const [addedToast, setAddedToast] = useState(false);
useEffect(() => { setSelectedPriceIdx(0); setBuyQty(1); setAddedToast(false);}, [product]);

if (!product) return null;
const en = PRODUCT_EN_FULL[product.code];
const isEn = lang === 'en';
const zh = parseZhDescription(product.description || '');
const priceStr = product.prices[selectedPriceIdx] || product.prices[0] || '';
const stock = getStock(product.code);
const direct = getSaleMode(product.code) === 'direct';

const add = () => addToCart({ code: product.code, cn: product.cn, en: product.en, price: priceStr, qty: buyQty, image: product.image});

const trio = product.scentPyramid?.top
? [
{ label: t(lang, '前调', 'Top'), value: product.scentPyramid.top},
{ label: t(lang, '中调', 'Heart'), value: product.scentPyramid.middle || ''},
{ label: t(lang, '后调', 'Base'), value: product.scentPyramid.base || ''},
]
: [
{ label: t(lang, '产地', 'Origin'), value: isEn && /[一-鿿]/.test(product.origin)? 'See notes': product.origin},
{ label: t(lang, '系列', 'Series'), value: isEn? SERIES_LABEL[product.series]?.en: SERIES_LABEL[product.series]?.zh},
{ label: t(lang, '编号', 'Work No.'), value: product.code},
];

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
onClick={() => { add(); setAddedToast(true); setTimeout(() => setAddedToast(false), 1800);}}
className={`flex-1 min-h-[48px] rounded-full text-sm font-semibold flex items-center justify-center gap-2 border transition-all ${
addedToast? 'bg-emerald-600 text-white border-emerald-600': 'bg-white text-[#1A2E1A] border-[#1A2E1A]/50 hover:border-[#D4AF37]'
}`}
>
{addedToast? <><CheckCircle2 className="w-4 h-4" /> {t(lang, '已加入购物车', 'Added')}</>: <><ShoppingBag className="w-4 h-4" /> {t(lang, '加入购物车', 'Add to Cart')}</>}
</button>
<button
onClick={() => { add(); onClose(); onOpenCart && onOpenCart();}}
className="flex-1 min-h-[48px] rounded-full bg-[#D75437] text-white text-sm font-bold hover:bg-[#c4452a] transition-colors"
>
{direct? t(lang, '立即购买', 'Buy Now'): t(lang, '到货提醒', 'Notify Me')}
</button>
</div>
<p className="text-[11px] text-[#7A6C55] text-center">
{stock > 0
? t(lang, `现货 ${stock} 件 · 超出库存可登记到货提醒`, `In stock (${stock}) · Extra quantity can join the waitlist`)
: t(lang, '暂时无货：加入购物车登记到货提醒，补货后第一时间联系您', 'Out of stock: add to cart to join the waitlist')}
</p>
</div>
);

return (
<DetailShell
image={product.image}
imageAlt={isEn? product.en: product.cn}
eyebrow={isEn ? SERIES_LABEL[product.series]?.en : SERIES_LABEL[product.series]?.zh}
title={isEn? product.en: product.cn}
subtitle={[isEn? product.cn: product.en, product.latinName].filter(Boolean).join(' · ')}
priceText={formatPrice(priceStr, currency)}
badge={t(lang, '本月主推', 'Monthly Pick')}
onClose={onClose}
buyBar={buyBar}
>
<Tagline text={isEn? (en?.intro || product.shortDesc): product.shortDesc} />
<InfoTrio items={trio} />
<AliceCard lang={lang} text={isEn? (en?.alice || ''): (product.aliceDiary?.content || product.aromatherapistNotes || '')} />
<EricNote lang={lang} origin={product.origin} text={isEn? (en?.eric || ''): (product.ericNotes || '')} />
<RitualSteps lang={lang} text={isEn? (en?.usage || ''): zh.usage} />
<Accordion
items={[
{ title: t(lang, '关于这件作品', 'About This Work'), body: isEn? (en?.detail || ''): zh.detail},
{ title: t(lang, '禁忌与注意', 'Cautions'), body: isEn? (en?.cautions || ''): zh.cautions},
{ title: t(lang, '产品档案', 'Product Dossier'), body: [
  `${t(lang, '编号', 'Work No.')}: ${product.code}`,
  product.latinName ? `${t(lang, '拉丁名', 'Latin')}: ${product.latinName}` : '',
  `${t(lang, '产地', 'Origin')}: ${product.origin}`,
  `${t(lang, '系列', 'Series')}: ${isEn ? SERIES_LABEL[product.series]?.en : SERIES_LABEL[product.series]?.zh}`,
  `${t(lang, '规格', 'Sizes')}: ${product.prices.join(' / ')}`,
  `${t(lang, '库存', 'Stock')}: ${stock > 0 ? stock : t(lang, '到货提醒登记中', 'Waitlist open')}`,
].filter(Boolean).join('\n') },
{
title: t(lang, '包装与运输', 'Packaging & Shipping'),
body: t(lang, '中国发货，处理 2–3 个工作日，国际配送 7–12 个工作日，单号可查。满 $49 包邮，未满运费 $12；付款后缺货全额退款。',
'Ships from China: 2–3 business days processing, 7–12 business days delivery, fully tracked. Free shipping over $49, otherwise $12. Full refund if out of stock after payment.'),
},
]}
/>
</DetailShell>
);
};

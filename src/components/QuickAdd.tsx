import React, { useState } from 'react';
import { CheckCircle2, ShoppingBag, BellRing } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { getStock, curatedUsdPrice } from '../data/commerce';
import { useStockVersion } from '../data/stockConfig';
import { useLang, t } from '../lib/useLang';
import { useCurrency, formatPrice, parseCnyPrice } from '../lib/useCurrency';

/**
 * 产品卡速选（2026-12-19 Eric 确认 C 方案）
 * - 规格 chips 直接点选（手机可点，44px 触控），价格随规格联动
 * - 价格串与详情页/购物车完全一致（同一 prices 数组，购物车按价格串区分规格）
 * - 有库存：加入购物车；无库存/筹备中：到货提醒（沿用现有 waitlist 入车约定）
 * - 无有效价格：不显示可购按钮，防误售
 */
export interface QuickAddProduct {
  code: string;
  cn: string;
  en: string;
  image?: string;
  prices: string[];
  /** 严选好物等单价产品：强制到货提醒（如 coming-soon 品控中） */
  forceWaitlist?: boolean;
  /** 单规格时的规格标签（如「礼盒装」）；缺省从价格串解析 */
  specLabel?: string;
  /** 严选 .99 定价精确美元显示（display = PayPal 实收），不走整数换算 */
  displayUsd?: number;
}

const specOf = (priceStr: string, fallback: string) => {
  const m = String(priceStr || '').match(/\/(.+)$/);
  return m ? m[1].trim() : fallback;
};

export const QuickAdd: React.FC<{ product: QuickAddProduct; dark?: boolean; compact?: boolean }> = ({ product, dark, compact }) => {
  const { addToCart } = useCart();
  const lang = useLang();
  const currency = useCurrency();
  useStockVersion();
  const prices = (product.prices || []).filter((p) => parseCnyPrice(p) > 0);
  const [idx, setIdx] = useState(0);
  const [added, setAdded] = useState(false);
  const selected = prices[Math.min(idx, prices.length - 1)] || '';
  const inStock = !product.forceWaitlist && getStock(product.code) > 0;

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!selected) return;
    addToCart({ code: product.code, cn: product.cn, en: product.en, price: selected, qty: 1, image: product.image });
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  if (!selected) {
    return (
      <span className={`inline-flex items-center gap-1 text-xs font-semibold ${dark ? 'text-[#C5B49A]' : 'text-[#8C7E6A]'}`}>
        <BellRing className="w-3.5 h-3.5" /> {t(lang, '到货提醒', 'Waitlist')}
      </span>
    );
  }

  return (
    <div className="w-full" onClick={(e) => e.stopPropagation()}>
      {prices.length > 1 && (
        <div className="flex flex-wrap gap-1.5 mb-2" role="group" aria-label={t(lang, '选择规格', 'Choose size')}>
          {prices.map((p, i) => (
            <button
              key={p}
              onClick={(e) => { e.stopPropagation(); setIdx(i); }}
              aria-pressed={i === idx}
              className={`min-h-[40px] px-3 rounded-full text-[11px] font-semibold transition-all ${
                i === idx
                  ? 'bg-[#1A2E1A] text-[#F6F2EB] ring-1 ring-[#D4AF37]'
                  : dark
                    ? 'bg-white/10 text-[#E8E2D5] border border-white/25 hover:border-[#D4AF37]'
                    : 'bg-[#F9F7F2] text-[#2D2D2A]/75 border border-[#2D2D2A]/15 hover:border-[#D4AF37]'
              }`}
            >
              {specOf(p, t(lang, '每件', 'Each'))}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className={`font-mono font-bold shrink-0 ${compact ? 'text-sm' : 'text-xs sm:text-sm'} ${dark ? 'text-[#D4AF37]' : 'text-[#2c2a26]'}`}>
          {(product.displayUsd ?? curatedUsdPrice(product.code)) != null && currency === 'USD' ? `$${(product.displayUsd ?? curatedUsdPrice(product.code))!.toFixed(2)}` : formatPrice(selected, currency)}
          {prices.length === 1 && product.specLabel && (
            <span className={`block text-[9px] font-sans font-medium ${dark ? 'text-[#C5B49A]' : 'text-[#8C7E6A]'}`}>{product.specLabel}</span>
          )}
          <span className={`block text-[8px] font-sans font-semibold ${inStock ? 'text-emerald-600' : 'text-amber-600'}`}>
            {inStock
              ? t(lang, `现货 ${getStock(product.code)} 件 · 可直接下单`, `In stock (${getStock(product.code)})`)
              : t(lang, '暂时无货 · 可登记到货提醒', 'Waitlist open')}
          </span>
        </span>
        <button
          onClick={handleAdd}
          className={`flex items-center gap-1 px-3.5 min-h-[44px] rounded-full text-xs font-semibold transition-all shrink-0 ${
            added
              ? 'bg-emerald-600 text-white'
              : inStock
                ? 'bg-[#D75437] text-white hover:bg-[#c4452a] hover:shadow-md hover:shadow-[#D75437]/25'
                : 'bg-[#2c2a26] text-[#d2c4ad] hover:bg-[#3a372f]'
          }`}
          title={inStock ? t(lang, '加入购物车', 'Add to Cart') : t(lang, '登记到货提醒', 'Join Waitlist')}
        >
          {added ? (
            <><CheckCircle2 className="added-pop w-3.5 h-3.5" /> {t(lang, '已加入', 'Added')}</>
          ) : inStock ? (
            <><ShoppingBag className="w-3.5 h-3.5" /> {compact ? t(lang, '加购', 'Add') : t(lang, '加入购物车', 'Add to Cart')}</>
          ) : (
            <><BellRing className="w-3.5 h-3.5" /> {t(lang, '到货提醒', 'Waitlist')}</>
          )}
        </button>
      </div>
    </div>
  );
};

/**
 * 卡片第二图（hover 切换，Shopify luxury theme 标配）：
 * 有真实 gallery 图用真图；无则同图近景裁切+暖调，营造细节视角，不冒充新实拍。
 * 手机无 hover 时不影响首图与速选操作。
 */
export const HoverSecondImage: React.FC<{ image: string; gallery?: string[]; alt: string; className?: string }> = ({ image, gallery, alt, className }) => {
  const second = (gallery || []).find((g) => g && g !== image);
  const onErr = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget;
    if (!el.src.includes('product-placeholder')) el.src = '/product-placeholder.svg';
  };
  return (
    <>
      <img loading="lazy" decoding="async" src={image} onError={onErr} alt={alt}
        className={`w-full h-full object-cover transition-all duration-700 group-hover:scale-105 ${second ? 'group-hover:opacity-0' : ''} ${className || ''}`} />
      <img loading="lazy" decoding="async" src={second || image} onError={onErr} alt="" aria-hidden="true"
        className={`absolute inset-0 w-full h-full object-cover opacity-0 transition-all duration-700 group-hover:opacity-100 pointer-events-none ${
          second ? 'scale-105 group-hover:scale-110' : 'scale-[1.45] group-hover:scale-[1.55] sepia-[0.25] saturate-[1.1]'
        }`}
        style={second ? undefined : { objectPosition: '72% 28%' }} />
    </>
  );
};

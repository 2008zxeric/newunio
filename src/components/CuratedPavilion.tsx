import React, { useEffect, useState } from 'react';
import { ShoppingBag, CheckCircle2, ShieldCheck, Truck, Globe2, Sparkles, X, Award, Leaf, PackageCheck, Timer } from 'lucide-react';
import { UnioLogo } from './UnioLogo';
import { CURATED_PRODUCTS, SHIPPING_POLICY } from '../data/commerce';
import { useCart } from '../context/CartContext';
import { useLang, t } from '../lib/useLang';
import { originEn } from '../lib/originEn';
import { usePicks, resolvePicks } from '../data/picksConfig';
import { useCurrency, formatPrice } from '../lib/useCurrency';
import { DetailShell, Tagline, InfoTrio, RitualSteps, Accordion } from './ProductDetailV2';

/**
 * 严选展馆 Curated Pavilion
 * 面向欧美市场的成熟成品线：UNIO 策展选品、品控、讲产地，现货直付。
 * 与 225 款馆藏陈列（确认库存后付款）严格分开。
 */
export function CuratedPavilion({ onSelectProduct }: { onSelectProduct?: (p: any) => void }) {
  const { addToCart } = useCart();
  const [addedCode, setAddedCode] = useState<string | null>(null);
  const lang = useLang();
  const currency = useCurrency();
  const now = new Date();
  // 本月严选名单：目录产品与 YX- 好物混排，顺序即 NO. 顺序
  const picksConfig = usePicks();
  const picks = resolvePicks(picksConfig.codes);
  // 下方好物区只展示未入选本月名单的 YX- 好物，避免同页重复
  const restCurated = CURATED_PRODUCTS.filter((p) => !picksConfig.codes.includes(p.code));
  const [detail, setDetail] = useState<any>(null);
  const [gallery, setGallery] = useState(0);
  // 详情画廊自动轮播（手动切换后继续轮播，营造视频感）
  useEffect(() => {
    if (!detail) return;
    const id = setInterval(() => setGallery((g) => (g + 1) % 2), 3600); // 氛围/产品两视图轮播
    return () => clearInterval(id);
  }, [detail]);
  // 距下一次每月更新（15 号）的真实天数，不造假
  const nextUpdate = new Date(now.getFullYear(), now.getMonth() + (now.getDate() >= 15 ? 1 : 0), 15);
  const daysToUpdate = Math.max(0, Math.ceil((nextUpdate.getTime() - now.getTime()) / 86400000));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
      {/* Hero 横幅：冬至氛围 + Ken Burns 缓慢推镜（模拟静音循环视频） */}
      <style>{`@keyframes unioKenBurns{0%{transform:scale(1.02) translate(0,0)}50%{transform:scale(1.14) translate(-1.5%,1%)}100%{transform:scale(1.02) translate(0,0)}} .unio-kenburns{animation:unioKenBurns 24s ease-in-out infinite} @keyframes unioFadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}} .unio-fade-up{animation:unioFadeUp .9s ease both}`}</style>
      <div className="relative rounded-[2rem] overflow-hidden min-h-[340px] sm:min-h-[420px] flex items-end shadow-2xl">
        <img src="/home-hero-bg.webp" alt="" className="unio-kenburns absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#141a14]/95 via-[#1A2E1A]/45 to-transparent" />
        <div className="relative w-full p-6 sm:p-10 text-[#f6f2eb] space-y-3 unio-fade-up">
          <p className="text-[11px] tracking-[0.4em] text-[#D4AF37] font-mono uppercase">UNIO Monthly Picks · {t(lang, '冬至特辑', 'Winter Solstice Edition')}</p>
          <h2 className="font-serif text-3xl sm:text-5xl font-bold leading-tight">{t(lang, 'UNIO 严选好物', 'UNIO Monthly Picks')}</h2>
          <p className="text-sm sm:text-base text-[#e8e2d5]/90 max-w-2xl leading-relaxed">
            {t(lang, '冬至夜最长，香气最暖。每月 15 号左右，从元·合·生·香四大系列挑出 10 款当月最好的作品，新入藏好物先在这里首发登记——同一品牌、同一品控，馆藏款现货直付、国际配送。',
              'The longest night of winter calls for the warmest scent. Around the 15th each month we pick ten finest works from the four UNIO series — new arrivals open for waitlist registration here first — same brand, same quality control, shipped worldwide.')}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] px-3 py-1.5 rounded-full bg-white/12 border border-white/25 backdrop-blur"><Timer className="w-3.5 h-3.5 text-[#D4AF37]" />{t(lang, `距下次更新约 ${daysToUpdate} 天`, `Next update in about ${daysToUpdate} days`)}</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] px-3 py-1.5 rounded-full bg-[#D75437]/90 border border-[#D75437]"><Sparkles className="w-3.5 h-3.5" />{t(lang, '首发限量 · 品控后上架', 'Limited first release · QC before launch')}</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] px-3 py-1.5 rounded-full bg-white/12 border border-white/25 backdrop-blur"><Truck className="w-3.5 h-3.5 text-[#D4AF37]" />{t(lang, '满 $49 包邮', 'Free shipping on orders $49+')}</span>
          </div>
        </div>
      </div>

      {/* 信任徽章行 */}
      <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
        {[
          { icon: Award, zh: '始于 2003 · 225 款作品', en: 'Since 2003 · 225 works' },
          { icon: Leaf, zh: '105 处产地地标', en: '105 places of origin' },
          { icon: ShieldCheck, zh: '样品实测品控', en: 'Sample-tested QC' },
          { icon: PackageCheck, zh: '破损包退换 · 缺货全额退款', en: 'Breakage covered · Full refund if out of stock' },
          { icon: Globe2, zh: 'PayPal 安全结账', en: 'Secure PayPal checkout' },
        ].map(({ icon: Icon, zh, en }) => (
          <span key={en} className="inline-flex items-center gap-1.5 text-[11px] px-3 py-1.5 rounded-full bg-white border border-[#8C7E6A]/30 text-[#2D2D2A]/80 shadow-xs">
            <Icon className="w-3.5 h-3.5 text-[#D75437]" />{t(lang, zh, en)}
          </span>
        ))}
      </div>

      {/* 服务承诺 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { icon: ShieldCheck, title: t(lang,'UNIO 品控','UNIO Quality Control'), desc: t(lang,'样品实测、成分核查后才上架，不合格不上架','Sample-tested and ingredient-checked before listing') },
          { icon: Truck, title: t(lang,'满 $49 包邮','Free shipping on orders $49+'), desc: t(lang,'未满运费 $12 · 国际小包 7–12 天 · 全程单号可查','Otherwise $12 · 7–12 business days · fully tracked') },
          { icon: Globe2, title: t(lang,'PayPal 美元结账','PayPal checkout in USD'), desc: t(lang,'海外买家保护，付款即确认订单','Buyer protection, order confirmed on payment') },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="bg-white rounded-2xl border border-[#8C7E6A]/20 p-4 flex gap-3 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all">
            <Icon className="w-5 h-5 text-[#D75437] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm text-[#2D2D2A]">{title}</p>
              <p className="text-xs text-[#2D2D2A]/65 mt-0.5 leading-relaxed">{desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* 本月主推 10 款（来自四大系列） */}
      <div className="space-y-4">
        <div className="flex items-end justify-between">
          <h3 className="font-serif text-xl font-bold text-[#2D2D2A]">{t(lang, `${parseInt(picksConfig.month.slice(5), 10) || now.getMonth() + 1} 月主推`, `${['January','February','March','April','May','June','July','August','September','October','November','December'][(parseInt(picksConfig.month.slice(5), 10) || now.getMonth() + 1) - 1]} Picks`)}</h3>
          <span className="text-xs text-[#8C7E6A]">{t(lang, '每月 15 号更新', 'Updated around the 15th each month')}</span>
        </div>
        <div className="reveal-stagger grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {picks.map((pick, i) => pick.kind === 'catalog' ? (() => { const x = pick.product; return (
            <div key={x.code} onClick={() => onSelectProduct?.(x)} className="spotlight-card group bg-white rounded-2xl border border-[#D4AF37]/50 ring-1 ring-[#1A2E1A]/10 p-3 space-y-2 cursor-pointer hover:shadow-xl hover:border-[#D4AF37] hover:-translate-y-1 transition-all duration-300">
              <div className="relative aspect-square rounded-xl overflow-hidden bg-[#F5F1E8]">
                <img loading="lazy" src={x.image} onError={(e) => { const el = e.currentTarget; if (!el.src.includes("product-placeholder")) el.src = "/product-placeholder.svg"; }} alt={lang === 'en' ? (x.en || x.cn) : x.cn} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                <span className="absolute top-2 left-2 text-[10px] px-2 py-0.5 rounded-full bg-[#1A2E1A]/90 border border-[#D4AF37]/60 text-[#E8E2D5] font-mono">NO.{i + 1}</span>
              </div>
              <div className="flex justify-between text-[10px] font-mono text-[#8C7E6A]"><span>{x.code}</span><span>{t(lang,'详情 →','Details →')}</span></div>
              <p className="font-serif font-bold text-sm text-[#2D2D2A] leading-snug">{lang === 'en' ? (x.en || x.cn) : x.cn}</p>
              <p className="text-xs text-[#2D2D2A]/55">{lang === 'en' ? originEn(x.origin) : x.origin}</p>
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#D75437] text-sm">{formatPrice(x.prices[0], currency)}</span>
                <button onClick={(e) => { e.stopPropagation(); addToCart({ code: x.code, cn: x.cn, en: x.en, price: x.prices[0], qty: 1, image: x.image }); setAddedCode(x.code); setTimeout(() => setAddedCode(null), 1500); }} className="text-xs px-3.5 min-h-[44px] rounded-full bg-[#1A2E1A] text-[#E8E2D5] font-semibold">{addedCode === x.code ? '✓' : (lang === 'en' ? 'Add' : '加购')}</button>
              </div>
            </div>
          ); })() : (() => { const x = pick.product; return (
            <div key={x.code} onClick={() => { setDetail(x); setGallery(0); }} className="spotlight-card group bg-[#1A2E1A] rounded-2xl border border-[#D4AF37]/60 ring-1 ring-[#1A2E1A]/20 p-3 space-y-2 cursor-pointer hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
              <div className="relative aspect-square rounded-xl overflow-hidden bg-[#2c2a26]">
                <img loading="lazy" src={x.image || "/home-hero-bg.webp"} onError={(e) => { const el = e.currentTarget; if (!el.src.includes("product-placeholder")) el.src = "/product-placeholder.svg"; }} alt={lang === 'en' ? x.en : x.cn} className="w-full h-full object-cover opacity-90 group-hover:scale-110 transition-transform duration-500" />
                <span className="absolute top-2 left-2 text-[10px] px-2 py-0.5 rounded-full bg-[#1A2E1A]/90 border border-[#D4AF37]/60 text-[#E8E2D5] font-mono">NO.{i + 1}</span>
                <span className="absolute top-2 right-2 text-[10px] px-2 py-0.5 rounded-full bg-[#D75437] text-white font-bold">{t(lang,'首发','NEW')}</span>
              </div>
              <div className="flex justify-between text-[10px] font-mono text-[#C5B49A]"><span>{x.code}</span><span>{t(lang,'详情 →','Details →')}</span></div>
              <p className="font-serif font-bold text-sm text-[#E8E2D5] leading-snug">{lang === 'en' ? x.en : x.cn}</p>
              <p className="text-xs text-[#C5B49A]">{lang === 'en' ? originEn(x.origin) : x.origin} · {x.status === 'live' ? t(lang,'现货','In Stock') : t(lang,'品控中','In QC')}</p>
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#D4AF37] text-sm">${x.priceUsd.toFixed(2)}</span>
                <button onClick={(e) => { e.stopPropagation(); addToCart({ code: x.code, cn: x.cn, en: x.en, price: x.priceCny, qty: 1 }); setAddedCode(x.code); setTimeout(() => setAddedCode(null), 1500); }} className="text-xs px-3.5 min-h-[44px] rounded-full bg-[#D75437] text-white font-semibold">{addedCode === x.code ? '✓' : (x.status === 'live' ? (lang === 'en' ? 'Add' : '加购') : t(lang,'到货提醒','Waitlist'))}</button>
              </div>
            </div>
          ); })())}
        </div>
      </div>

      {/* 产品 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {restCurated.map((p) => (
          <div
            key={p.code}
            className="bg-white rounded-3xl border border-[#2D2D2A]/10 hover:border-[#D4AF37] hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 p-5 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono text-[#8C7E6A]">{p.code} · {lang === 'en' ? originEn(p.origin) : p.origin}</span>
                {p.status === 'live' ? (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                    {t(lang,'现货','In Stock')}
                  </span>
                ) : (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-semibold">
                    {t(lang,'筹备中','Coming Soon')}
                  </span>
                )}
              </div>
              <button
                onClick={() => { setDetail(p); setGallery(0); }}
                className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-gradient-to-br from-[#2c2a26] to-[#16211b] flex flex-col items-center justify-center text-center px-6 cursor-pointer group"
                title={t(lang, '查看详情', 'View details')}
              >
                <img src="/home-hero-bg.webp" alt="" className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:opacity-60 group-hover:scale-110 transition-all duration-700" />
                <span className="relative"><UnioLogo size={44} /></span>
                <p className="relative font-serif text-[#f6f2eb] text-lg font-bold mt-2">{lang === 'en' ? p.en : p.cn}</p>
                {lang !== 'en' && <p className="relative text-[11px] text-[#d5cbb9] italic mt-1">{p.en}</p>}
                <span className="relative mt-3 text-[11px] px-3 py-1 rounded-full bg-white/15 text-[#f6f2eb] border border-white/25">{t(lang, '查看内页 →', 'View details →')}</span>
              </button>
              <p className="text-xs text-[#2D2D2A]/75 leading-relaxed">{lang === 'en' ? p.descEn : p.descCn}</p>
            </div>
            <div className="pt-4 mt-4 border-t border-[#2D2D2A]/10 flex items-center justify-between gap-2">
              <span className="font-mono font-bold text-[#2c2a26]">
                ${p.priceUsd.toFixed(2)}
                <span className="text-[10px] text-[#8C7E6A] font-normal ml-1">USD</span>
              </span>
              {p.status === 'live' ? (
                <button
                  onClick={() => {
                    addToCart({ code: p.code, cn: p.cn, en: p.en, price: p.priceCny, qty: 1 });
                    setAddedCode(p.code);
                    setTimeout(() => setAddedCode((c) => (c === p.code ? null : c)), 1600);
                  }}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all ${
                    addedCode === p.code
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#D75437] text-white hover:bg-[#c4452a]'
                  }`}
                >
                  {addedCode === p.code ? (
                    <><CheckCircle2 className="w-3.5 h-3.5" /> {t(lang,'已加入','Added')}</>
                  ) : (
                    <><ShoppingBag className="w-3.5 h-3.5" /> {t(lang,'加入购物车','Add to Cart')}</>
                  )}
                </button>
              ) : (
                <button
                  onClick={() => {
                    addToCart({ code: p.code, cn: p.cn, en: p.en, price: p.priceCny, qty: 1 });
                    setAddedCode(p.code);
                    setTimeout(() => setAddedCode((c) => (c === p.code ? null : c)), 1600);
                  }}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all ${
                    addedCode === p.code ? 'bg-emerald-600 text-white' : 'bg-[#2c2a26] text-[#d2c4ad] hover:bg-[#3a372f]'
                  }`}
                >
                  {addedCode === p.code ? t(lang, '已加入', 'Added') : t(lang, '登记到货提醒', 'Join Waitlist')}
                </button>
              )}
            </div>
          </div>
        ))}

        {/* 东方生活四境：严选好物的场景结构 */}
        <div className="rounded-3xl border border-dashed border-[#8C7E6A]/40 p-5 flex flex-col items-center justify-center text-center min-h-[280px]">
          <p className="font-serif text-[#8C7E6A] font-bold">{t(lang,'东方生活四境 · 陆续入藏','Four Realms of Oriental Living · Arriving Soon')}</p>
          <p className="text-xs text-[#2D2D2A]/55 mt-2 leading-relaxed">
            {t(lang,'焚香 · 扩香','Incense · Diffusion')}<br />
            {t(lang,'身体 · 空间','Body · Space')}<br />
            {t(lang,'每一款先过 UNIO 品控，再进入馆藏','Every piece passes UNIO quality control before joining the collection')}
          </p>
        </div>
      </div>


      {/* 线香礼盒详情与 FAQ（英文优先，海外客人落地内容） */}
      <div className="bg-[#2c2a26] rounded-3xl p-6 sm:p-8 text-[#e8e2d5] space-y-5">
        <div className="text-center space-y-2">
          <p className="text-[10px] tracking-[0.35em] text-[#C5B49A] font-mono uppercase">First Curated Release</p>
          <h3 className="font-serif text-2xl font-bold">{t(lang, '东方线香礼盒 · 三香', 'Oriental Incense Gift Set · Trio')}</h3>
          <p className="text-xs text-[#b4aca2] max-w-xl mx-auto leading-relaxed">
            {t(lang, '源自福建永春——中国制香重镇。檀香沉静、沉香深邃、桂花清甜，一盒尝遍东方香气的三种性格。',
              'From Yongchun, Fujian — China\'s incense heartland. Calm sandalwood, deep agarwood, sweet osmanthus: three Oriental moods in one box.')}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
          {[
            { cn: '檀香', en: 'Sandalwood', d: t(lang, '沉静木质，冥想与阅读', 'Calm woods for meditation & reading') },
            { cn: '沉香', en: 'Agarwood', d: t(lang, '深邃树脂，夜晚放松', 'Deep resin for evening unwind') },
            { cn: '桂花', en: 'Osmanthus', d: t(lang, '清甜花香，晨间唤醒', 'Sweet florals for slow mornings') },
          ].map((x) => (
            <div key={x.en} className="rounded-2xl bg-white/5 border border-[#C5B49A]/20 p-4">
              <p className="font-serif font-bold">{lang === 'en' ? x.en : x.cn}</p>
              {lang !== 'en' && <p className="text-[11px] text-[#b4aca2] italic">{x.en}</p>}
              <p className="text-xs text-[#d5cbb9] mt-2">{x.d}</p>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs leading-relaxed text-[#d5cbb9]">
          <div>
            <p className="font-bold text-[#f6f2eb] mb-1">{t(lang, '怎么用', 'How to use')}</p>
            <p>{t(lang, '点燃香头，轻扇熄明火，置于香插。通风处使用，每次一支，约燃 20–30 分钟。',
              'Light the tip, fan out the flame, rest on the holder. Use in a ventilated space, one stick at a time, about 20–30 minutes.')}</p>
          </div>
          <div>
            <p className="font-bold text-[#f6f2eb] mb-1">{t(lang, '什么时候能买', 'When can I buy')}</p>
            <p>{t(lang, '样品品控中，首批限量。点「登记到货提醒」留下邮箱，上架第一时间通知你。',
              'Now in quality testing, first batch limited. Join the waitlist and we will email you at launch.')}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-[#8C7E6A]/20 p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
        {lang !== 'zh' && (<div>
          <p className="font-serif font-bold text-[#2D2D2A] mb-2">Shipping Policy</p>
          {SHIPPING_POLICY.linesEn.map((l) => (
            <p key={l} className="text-xs text-[#2D2D2A]/70 leading-relaxed">· {l}</p>
          ))}
          <p className="text-xs text-[#2D2D2A]/70 leading-relaxed mt-2">
            · Free shipping on orders over $49; otherwise $12 flat.
          </p>
          <p className="text-xs text-[#2D2D2A]/70 leading-relaxed">
            · If an item is out of stock after payment, we refund in full.
          </p>
        </div>)}
        {lang !== 'en' && (<div>
          <p className="font-serif font-bold text-[#2D2D2A] mb-2">发货政策</p>
          {SHIPPING_POLICY.linesCn.map((l) => (
            <p key={l} className="text-xs text-[#2D2D2A]/70 leading-relaxed">· {l}</p>
          ))}
          <p className="text-xs text-[#2D2D2A]/70 leading-relaxed mt-2">· 满 $49 包邮，未满运费 $12。</p>
          <p className="text-xs text-[#2D2D2A]/70 leading-relaxed">· 付款后如缺货，全额退款。</p>
        </div>)}
      </div>

      <p className="text-center text-[11px] text-[#8C7E6A] leading-relaxed">
        {t(lang,'严选产品由 UNIO 策展选品并品控，与馆藏作品分开陈列、分开结算。','Curated pieces are selected and quality-checked by UNIO, shown and settled separately from the collection.')}<br />
        {t(lang,'馆藏作品默认每款现货 1 件；超出库存的部分登记到货提醒，补货后联系确认再付款。','Collection works are one piece in stock by default; beyond that, join the waitlist and we confirm before payment when restocked.')}
      </p>
      {/* 产品内页：V2 骨架（严选墨绿金边 + NO. 徽章） */}
      {detail && (
        <DetailShell
          curated
          image={["/home-hero-bg.webp","/product-placeholder.svg"][gallery]}
          imageAlt={detail.en}
          eyebrow={`UNIO Curated · ${detail.code}`}
          title={lang==='en'?detail.en:detail.cn}
          subtitle={lang==='en'?originEn(detail.origin):detail.en}
          priceText={`$${detail.priceUsd.toFixed(2)}`}
          badge={`NO.${CURATED_PRODUCTS.findIndex((x)=>x.code===detail.code)+1} · ${t(lang,'本月严选','Monthly Pick')}`}
          onClose={() => setDetail(null)}
          buyBar={
            <div className="space-y-2 lg:space-y-3">
              <div className="flex justify-center lg:justify-start gap-2">
                {[t(lang,'氛围','Scene'),t(lang,'产品','Product')].map((g,i)=>(
                  <button key={g} onClick={()=>setGallery(i)} className={`min-h-[44px] text-[11px] px-4 rounded-full border ${gallery===i?'bg-[#1A2E1A] text-[#F6F2EB] border-[#1A2E1A]':'bg-white text-[#2D2D2A] border-[#8C7E6A]/40'}`}>{g}</button>
                ))}
              </div>
              <button onClick={() => { addToCart({ code: detail.code, cn: detail.cn, en: detail.en, price: detail.priceCny, qty: 1 }); setDetail(null); }} className="w-full min-h-[52px] rounded-full bg-[#D75437] text-white font-bold hover:bg-[#c4452a] transition-colors">
                {detail.status==='live'?t(lang,'加入购物车','Add to Cart'):t(lang,'登记到货提醒','Join Waitlist')} · ${detail.priceUsd.toFixed(2)}
              </button>
              <p className="text-[11px] leading-relaxed text-[#8C7E6A] text-center lg:text-left">{t(lang,'图片为氛围示意，实物图样品定版后更新 · 样品品控中，首批限量','Atmosphere imagery shown; real photos after final QC · Limited first batch')}</p>
            </div>
          }
        >
          <Tagline text={lang==='en'?detail.descEn:detail.descCn} />
          <InfoTrio items={[
            { label: t(lang,'产地','Origin'), value: lang==='en'?originEn(detail.origin):detail.origin },
            { label: t(lang,'状态','Status'), value: detail.status==='live'?t(lang,'现货','In Stock'):t(lang,'品控中','In QC') },
            { label: t(lang,'价格','Price'), value: `$${detail.priceUsd.toFixed(2)}` },
          ]} />
          <div className="px-6 sm:px-10 lg:px-12 pb-8">
            <p className="text-[10px] tracking-[0.35em] text-[#8C7E6A] font-mono uppercase">{t(lang,'策展人说','Curator\'s Note')}</p>
            <p className="font-serif text-[15px] leading-[1.9] text-[#2D2D2A] mt-3">{lang==='en'?(detail.storyEn||detail.descEn):(detail.storyCn||detail.descCn)}</p>
          </div>
          <RitualSteps lang={lang} text={lang==='en'?(detail.usageEn||''):(detail.usageCn||'')} />
          <Accordion items={[
            { title: t(lang,'构成 / 包含','What is included'), body: [...((lang==='en'?detail.contentsEn:detail.contentsCn)||[]).map((c:string)=>`· ${c}`), lang==='en'?detail.specsEn:detail.specsCn].filter(Boolean).join('\n') },
            { title: t(lang,'禁忌与注意','Cautions'), body: lang==='en'?(detail.cautionsEn||''):(detail.cautionsCn||'') },
            { title: t(lang,'包装与运输','Packaging & Shipping'), body: `${lang==='en'?(detail.packagingEn||''):(detail.packagingCn||'')}\n${t(lang,'满 $49 包邮，未满运费 $12。中国发货，好物处理 5–7 个工作日，国际配送 7–12 个工作日，单号可查；付款后缺货全额退款；如产生进口关税由买家承担；破损拍照联系我们补发或退款。','Free shipping on orders $49+, otherwise $12. Ships from China: 5–7 business days processing, 7–12 business days delivery, tracked. Full refund if out of stock. Import duties/taxes, if any, are the buyer’s responsibility. Broken on arrival? Send a photo and we replace or refund.')}` },
          ]} />
        </DetailShell>
      )}
    </div>
  );
}
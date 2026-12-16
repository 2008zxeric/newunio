import React, { useState } from 'react';
import { ShoppingBag, CheckCircle2, ShieldCheck, Truck, Globe2, Sparkles, X } from 'lucide-react';
import { UnioLogo } from './UnioLogo';
import { CURATED_PRODUCTS, SHIPPING_POLICY } from '../data/commerce';
import { useCart } from '../context/CartContext';
import { useLang, t } from '../lib/useLang';
import { ALL_PRODUCTS } from '../data/catalogData';
import { MONTHLY_PICK_CODES } from '../data/monthlyPicks';
import { useCurrency, formatPrice } from '../lib/useCurrency';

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
  const picks = MONTHLY_PICK_CODES.map((c) => ALL_PRODUCTS.find((x) => x.code === c)).filter(Boolean) as typeof ALL_PRODUCTS;
  const [detail, setDetail] = useState<any>(null);
  const [gallery, setGallery] = useState(0);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
      {/* 头部 */}
      <div className="text-center space-y-3">
        <p className="text-[11px] tracking-[0.35em] text-[#8C7E6A] font-mono uppercase">
          UNIO Monthly Picks · Updated around the 15th
        </p>
        <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#2D2D2A]">
          UNIO 严选好物
        </h2>
        <p className="text-sm text-[#2D2D2A]/70 max-w-2xl mx-auto leading-relaxed">
          严选好物是 UNIO 的每月主推频道：每月 15 号左右，从元·合·生·香四大系列中挑出 10 款当月最好的作品，
          新入藏的好物也先在这里首发。同一品牌、同一品控，现货直付、国际配送。
        </p>
        <p className="text-xs text-[#8C7E6A] italic">
          Ten picks a month from the four UNIO series — new arrivals debut here first.
        </p>
      </div>

      {/* 服务承诺 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { icon: ShieldCheck, title: 'UNIO 品控', desc: '样品实测、成分核查后才上架，不合格不上架' },
          { icon: Truck, title: '满 $49 包邮', desc: '未满运费 $12 · 国际小包 7–12 天 · 全程单号可查' },
          { icon: Globe2, title: 'PayPal 美元结账', desc: '海外买家保护，付款即确认订单' },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="bg-white rounded-2xl border border-[#8C7E6A]/20 p-4 flex gap-3 shadow-xs">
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
          <h3 className="font-serif text-xl font-bold text-[#2D2D2A]">{now.getMonth() + 1} 月主推 · Monthly Picks</h3>
          <span className="text-xs text-[#8C7E6A]">每月 15 号更新 · Updated monthly</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {picks.map((x, i) => (
            <div key={x.code} onClick={() => onSelectProduct?.(x)} className="bg-white rounded-2xl border border-[#8C7E6A]/20 p-3 space-y-2 cursor-pointer hover:shadow-lg hover:border-[#8C7E6A] transition-all">
              <div className="relative aspect-square rounded-xl overflow-hidden bg-[#F5F1E8]">
                <img loading="lazy" src={x.image} onError={(e) => { const el = e.currentTarget; if (!el.src.includes("product-placeholder")) el.src = "/product-placeholder.svg"; }} alt={x.cn} className="w-full h-full object-cover" />
                <span className="absolute top-2 left-2 text-[10px] px-2 py-0.5 rounded-full bg-[#1A2E1A]/85 text-[#E8E2D5] font-mono">NO.{i + 1}</span>
              </div>
              <div className="flex justify-between text-[10px] font-mono text-[#8C7E6A]"><span>{x.code}</span><span>详情 →</span></div>
              <p className="font-serif font-bold text-sm text-[#2D2D2A] leading-snug">{lang === 'en' ? (x.en || x.cn) : x.cn}</p>
              <p className="text-[11px] text-[#2D2D2A]/55">{x.origin}</p>
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#D75437] text-sm">{formatPrice(x.prices[0], currency)}</span>
                <button onClick={(e) => { e.stopPropagation(); addToCart({ code: x.code, cn: x.cn, en: x.en, price: x.prices[0], qty: 1, image: x.image }); setAddedCode(x.code); setTimeout(() => setAddedCode(null), 1500); }} className="text-[11px] px-2.5 py-1 rounded-full bg-[#1A2E1A] text-[#E8E2D5]">{addedCode === x.code ? '✓' : (lang === 'en' ? 'Add' : '加购')}</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 产品 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {CURATED_PRODUCTS.map((p) => (
          <div
            key={p.code}
            className="bg-white rounded-3xl border border-[#2D2D2A]/10 hover:border-[#8C7E6A] hover:shadow-xl transition-all p-5 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono text-[#8C7E6A]">{p.code} · {p.origin}</span>
                {p.status === 'live' ? (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                    现货 In Stock
                  </span>
                ) : (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-semibold">
                    筹备中 Coming Soon
                  </span>
                )}
              </div>
              <button
                onClick={() => { setDetail(p); setGallery(0); }}
                className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-gradient-to-br from-[#2c2a26] to-[#16211b] flex flex-col items-center justify-center text-center px-6 cursor-pointer group"
                title={t(lang, '查看详情', 'View details')}
              >
                <img src="/home-hero-bg.webp" alt="" className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:opacity-55 transition-opacity" />
                <span className="relative"><UnioLogo size={44} /></span>
                <p className="relative font-serif text-[#f6f2eb] text-lg font-bold mt-2">{lang === 'en' ? p.en : p.cn}</p>
                <p className="relative text-[11px] text-[#d5cbb9] italic mt-1">{lang === 'en' ? p.cn : p.en}</p>
                <span className="relative mt-3 text-[11px] px-3 py-1 rounded-full bg-white/15 text-[#f6f2eb] border border-white/25">{t(lang, '查看内页 →', 'View details →')}</span>
              </button>
              <p className="text-xs text-[#2D2D2A]/75 leading-relaxed">{p.descCn}</p>
              <p className="text-[11px] text-[#2D2D2A]/55 italic leading-relaxed">{p.descEn}</p>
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
                    <><CheckCircle2 className="w-3.5 h-3.5" /> 已加入</>
                  ) : (
                    <><ShoppingBag className="w-3.5 h-3.5" /> 加入购物车</>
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
          <p className="font-serif text-[#8C7E6A] font-bold">东方生活四境 · 陆续入藏</p>
          <p className="text-xs text-[#2D2D2A]/55 mt-2 leading-relaxed">
            焚香 Incense · 扩香 Diffusion<br />
            身体 Body · 空间 Space<br />
            每一款先过 UNIO 品控，再进入馆藏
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
              <p className="text-[11px] text-[#b4aca2] italic">{lang === 'en' ? x.cn : x.en}</p>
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
        <div>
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
        </div>
        <div>
          <p className="font-serif font-bold text-[#2D2D2A] mb-2">发货政策</p>
          {SHIPPING_POLICY.linesCn.map((l) => (
            <p key={l} className="text-xs text-[#2D2D2A]/70 leading-relaxed">· {l}</p>
          ))}
          <p className="text-xs text-[#2D2D2A]/70 leading-relaxed mt-2">· 满 $49 包邮，未满运费 $12。</p>
          <p className="text-xs text-[#2D2D2A]/70 leading-relaxed">· 付款后如缺货，全额退款。</p>
        </div>
      </div>

      <p className="text-center text-[11px] text-[#8C7E6A] leading-relaxed">
        严选产品由 UNIO 策展选品并品控，与馆藏作品分开陈列、分开结算。<br />
        馆藏作品默认每款现货 1 件；超出库存的部分登记到货提醒，补货后联系确认再付款。
      </p>
      {/* 产品内页（详情弹窗） */}
      {detail && (
        <div className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6" onClick={() => setDetail(null)}>
          <div className="bg-[#F9F7F2] w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="relative h-60 sm:h-80">
              <img src={["/home-hero-bg.webp","/product-placeholder.svg","/splash-clover.webp"][gallery]} alt={detail.en} className="absolute inset-0 w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#2c2a26]/90 via-[#2c2a26]/30 to-transparent" />
              <button onClick={() => setDetail(null)} className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/90 flex items-center justify-center hover:bg-white" aria-label="Close"><X className="w-4 h-4" /></button>
              <div className="absolute top-4 left-4 flex gap-2">
                {[t(lang,'氛围','Scene'),t(lang,'产品','Product'),t(lang,'品牌','Brand')].map((g,i)=>(
                  <button key={g} onClick={()=>setGallery(i)} className={`text-[11px] px-3 py-1 rounded-full border ${gallery===i?'bg-white text-[#2c2a26] border-white':'bg-black/30 text-white border-white/40'}`}>{g}</button>
                ))}
              </div>
              <div className="absolute bottom-5 left-6 right-6 flex items-end gap-4">
                <UnioLogo size={52} />
                <div>
                  <p className="text-[10px] tracking-[0.35em] text-[#C5B49A] font-mono uppercase">UNIO Curated · {detail.code} · {detail.origin}</p>
                  <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#f6f2eb]">{lang==='en'?detail.en:detail.cn}</h3>
                  <p className="text-xs text-[#d5cbb9] italic">{lang==='en'?detail.cn:detail.en}</p>
                </div>
                <span className="ml-auto font-mono font-bold text-[#f6f2eb] text-xl">${detail.priceUsd.toFixed(2)}</span>
              </div>
            </div>
            <div className="p-6 sm:p-8 space-y-5 text-sm leading-relaxed text-[#2D2D2A]/85">
              <p className="text-[11px] text-[#8C7E6A]">{t(lang,'图片为氛围示意，实物图样品定版后更新。','Atmosphere imagery shown; real product photos after final QC.')}</p>
              <p>{lang==='en'?(detail.storyEn||detail.descEn):(detail.storyCn||detail.descCn)}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-2xl bg-white border border-[#8C7E6A]/20 p-4 space-y-1">
                  <p className="font-bold">{t(lang,'构成 / 包含','What is included')}</p>
                  {(lang==='en'?detail.contentsEn:detail.contentsCn)?.map((c:string)=>(<p key={c}>· {c}</p>))}
                  <p className="text-[#8C7E6A] pt-1">{lang==='en'?detail.specsEn:detail.specsCn}</p>
                </div>
                <div className="rounded-2xl bg-white border border-[#8C7E6A]/20 p-4 space-y-1">
                  <p className="font-bold">{t(lang,'包装','Packaging')}</p>
                  <p>{lang==='en'?detail.packagingEn:detail.packagingCn}</p>
                  <p className="font-bold pt-2">{t(lang,'发货与价格','Shipping & price')}</p>
                  <p>${detail.priceUsd.toFixed(2)} USD · {t(lang,'满 $49 包邮，未满运费 $12','Free shipping over $49, otherwise $12')}</p>
                  <p>{t(lang,'中国发货，好物处理 5–7 个工作日，国际配送 7–12 个工作日，单号可查；付款后缺货全额退款。','Ships from China: 5–7 business days processing for curated goods, 7–12 business days delivery, tracked. Full refund if out of stock.')}</p>
                </div>
                <div className="rounded-2xl bg-white border border-[#8C7E6A]/20 p-4 space-y-1">
                  <p className="font-bold">{t(lang,'使用说明','How to use')}</p>
                  <p>{lang==='en'?detail.usageEn:detail.usageCn}</p>
                </div>
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-1">
                  <p className="font-bold">{t(lang,'禁忌与注意','Cautions')}</p>
                  <p>{lang==='en'?detail.cautionsEn:detail.cautionsCn}</p>
                </div>
              </div>
              <p className="text-[11px] text-[#8C7E6A]">{t(lang,'样品品控中，首批限量。登记到货提醒留下邮箱，上架第一时间通知。','Now in quality testing, first batch limited. Join the waitlist for launch notice.')}</p>
              <button onClick={() => { addToCart({ code: detail.code, cn: detail.cn, en: detail.en, price: detail.priceCny, qty: 1 }); setDetail(null); }} className="w-full py-3.5 rounded-full bg-[#D75437] text-white font-bold hover:bg-[#c4452a] transition-colors">
                {detail.status==='live'?t(lang,'加入购物车','Add to Cart'):t(lang,'登记到货提醒','Join Waitlist')} · ${detail.priceUsd.toFixed(2)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
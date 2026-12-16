import React, { useState } from 'react';
import { ShoppingBag, CheckCircle2, ShieldCheck, Truck, Globe2, Sparkles } from 'lucide-react';
import { CURATED_PRODUCTS, SHIPPING_POLICY } from '../data/commerce';
import { useCart } from '../context/CartContext';

/**
 * 严选展馆 Curated Pavilion
 * 面向欧美市场的成熟成品线：UNIO 策展选品、品控、讲产地，现货直付。
 * 与 225 款馆藏陈列（确认库存后付款）严格分开。
 */
export function CuratedPavilion() {
  const { addToCart } = useCart();
  const [addedCode, setAddedCode] = useState<string | null>(null);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
      {/* 头部 */}
      <div className="text-center space-y-3">
        <p className="text-[11px] tracking-[0.35em] text-[#8C7E6A] font-mono uppercase">
          UNIO Curated Pavilion
        </p>
        <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#2D2D2A]">
          东方严选展馆
        </h2>
        <p className="text-sm text-[#2D2D2A]/70 max-w-2xl mx-auto leading-relaxed">
          这里是 UNIO 为海外朋友策展的成熟成品：每一款都经过选品、试香与品控，
          现货直付、国际配送。馆藏 225 款作品默认每款现货 1 件可直接下单，
          超出库存可登记到货提醒；严选展馆为备货成品，有货即发。
        </p>
        <p className="text-xs text-[#8C7E6A] italic">
          Curated Oriental fragrance, quality-checked by UNIO since 2003. In stock, ships worldwide.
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
              <div className="aspect-[4/3] rounded-2xl bg-gradient-to-br from-[#2c2a26] to-[#16211b] flex flex-col items-center justify-center text-center px-6">
                <Sparkles className="w-6 h-6 text-[#d2c4ad] mb-2" />
                <p className="font-serif text-[#f6f2eb] text-lg font-bold">{p.cn}</p>
                <p className="text-[11px] text-[#b4aca2] italic mt-1">{p.en}</p>
              </div>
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
                <span className="text-xs text-[#8C7E6A]">样品品控中，敬请期待</span>
              )}
            </div>
          </div>
        ))}

        {/* 筹备中占位 */}
        <div className="rounded-3xl border border-dashed border-[#8C7E6A]/40 p-5 flex flex-col items-center justify-center text-center min-h-[280px]">
          <p className="font-serif text-[#8C7E6A] font-bold">更多东方成品筹备中</p>
          <p className="text-xs text-[#2D2D2A]/55 mt-2 leading-relaxed">
            车载香膏 · 家居香氛 · 香囊<br />
            每一款先过 UNIO 品控，再与你见面
          </p>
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
    </div>
  );
}

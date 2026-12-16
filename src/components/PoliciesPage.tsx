import React, { useState } from 'react';
import { Truck, RotateCcw, ShieldCheck, Mail } from 'lucide-react';
import { SHIPPING_POLICY } from '../data/commerce';
import { useLang, t } from '../lib/useLang';

/**
 * 独立站政策页：发货 / 退换 / 隐私 / 联系（中英双语）
 * 海外买家下单前最常查的四件事，页脚与结算页均可达。
 */
const TABS = [
  { id: 'shipping', zh: '发货政策', en: 'Shipping', icon: Truck },
  { id: 'returns', zh: '退换政策', en: 'Returns', icon: RotateCcw },
  { id: 'privacy', zh: '隐私政策', en: 'Privacy', icon: ShieldCheck },
  { id: 'contact', zh: '联系我们', en: 'Contact', icon: Mail },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function PoliciesPage({ initialTab = 'shipping' }: { initialTab?: TabId }) {
  const [tab, setTab] = useState<TabId>(initialTab);
  const lang = useLang();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <p className="text-[11px] tracking-[0.35em] text-[#8C7E6A] font-mono uppercase text-center">
        UNIO AROMA · Policies
      </p>
      <h2 className="font-serif text-3xl font-bold text-[#2D2D2A] text-center mt-2">{t(lang, '购物须知', 'Shopping Guide')}</h2>

      <div className="flex flex-wrap justify-center gap-2 mt-8">
        {TABS.map(({ id, zh, en, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all ${
              tab === id
                ? 'bg-[#2c2a26] text-[#d2c4ad]'
                : 'bg-white border border-[#8C7E6A]/30 text-[#2D2D2A]/70 hover:border-[#8C7E6A]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {t(lang, zh, en)}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-3xl border border-[#8C7E6A]/20 p-6 sm:p-8 mt-6 space-y-6 text-sm leading-relaxed text-[#2D2D2A]/85">
        {tab === 'shipping' && (
          <>
            <section className="only-en">
              <h3 className="font-serif font-bold text-base mb-2">Shipping Policy</h3>
              {SHIPPING_POLICY.linesEn.map((l) => (
                <p key={l}>· {l}</p>
              ))}
              <p>· Free shipping on orders over $49; otherwise a flat $12.</p>
              <p>· Orders are confirmed by email; tracking is emailed once shipped.</p>
            </section>
            <section className="only-zh">
              <h3 className="font-serif font-bold text-base mb-2">发货政策</h3>
              {SHIPPING_POLICY.linesCn.map((l) => (
                <p key={l}>· {l}</p>
              ))}
              <p>· 满 $49 包邮，未满运费 $12。</p>
              <p>· 订单确认与物流单号均通过邮件发送，也可在「我的订单」查看。</p>
            </section>
          </>
        )}

        {tab === 'returns' && (
          <>
            <section className="only-en">
              <h3 className="font-serif font-bold text-base mb-2">Returns & Refunds</h3>
              <p>· If an item is out of stock after payment, we refund in full automatically.</p>
              <p>· Damaged or wrong items: contact us within 14 days of delivery with photos; we reship or refund.</p>
              <p>· For hygiene reasons, opened essential oils and incense cannot be returned unless defective.</p>
              <p>· Refunds go back to the original PayPal account within 5–10 business days after approval.</p>
            </section>
            <section className="only-zh">
              <h3 className="font-serif font-bold text-base mb-2">退换与退款</h3>
              <p>· 付款后如缺货，自动全额退款。</p>
              <p>· 破损或错发：收货后 14 天内联系并附照片，我们补发或退款。</p>
              <p>· 出于卫生原因，已开封精油与线香非质量问题不退换。</p>
              <p>· 退款退回原 PayPal 账户，审核后 5–10 个工作日到账。</p>
            </section>
          </>
        )}

        {tab === 'privacy' && (
          <>
            <section className="only-en">
              <h3 className="font-serif font-bold text-base mb-2">Privacy Policy</h3>
              <p>· We collect only what an order needs: contact details, shipping address and order history.</p>
              <p>· Payments are processed by PayPal; we never see or store your card details.</p>
              <p>· We do not sell personal data. Order emails are transactional only.</p>
              <p>· To access or delete your data, email us and we will respond within 7 days.</p>
            </section>
            <section className="only-zh">
              <h3 className="font-serif font-bold text-base mb-2">隐私政策</h3>
              <p>· 我们只收集订单所需信息：联系方式、收货地址与订单记录。</p>
              <p>· 付款由 PayPal 处理，我们不接触、不存储您的银行卡信息。</p>
              <p>· 我们不出售个人数据；订单邮件仅用于交易通知。</p>
              <p>· 查询或删除个人数据请邮件联系，我们在 7 天内回复。</p>
            </section>
          </>
        )}

        {tab === 'contact' && (
          <>
            <section className="only-en">
              <h3 className="font-serif font-bold text-base mb-2">Contact Us</h3>
              <p>
                Email:{' '}
                <a href="mailto:2026unio@gmail.com" className="text-[#D75437] font-semibold hover:underline">
                  2026unio@gmail.com
                </a>
              </p>
              <p>· We reply within 1–2 business days (China time, UTC+8).</p>
              <p>· For order questions, please include your order number.</p>
            </section>
            <section className="only-zh">
              <h3 className="font-serif font-bold text-base mb-2">联系我们</h3>
              <p>
                邮箱：
                <a href="mailto:2026unio@gmail.com" className="text-[#D75437] font-semibold hover:underline">
                  2026unio@gmail.com
                </a>
              </p>
              <p>· 我们在 1–2 个工作日内回复。</p>
              <p>· 订单问题请附订单号，处理更快。</p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

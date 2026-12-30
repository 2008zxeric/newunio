import React, { useEffect, useRef, useState } from 'react';
import { useLang, t } from '../lib/useLang';

/**
 * PayPal 美元结账按钮（海外用户）
 * Client ID 以代码为准（2026-12-30 切换至新商家账号 Live App「unioaroma」）。
 * 不再读 Vercel 环境变量 VITE_PAYPAL_CLIENT_ID：env 中若残留旧账号 ID
 * 会静默覆盖代码，且当前无法经连接器核查/修改 env，故移除覆盖路径，
 * 确保线上实际生效的就是下面这个 ID。日后换 ID 改这里并走 PR 即可。
 * Client ID 是公开标识符，非密钥，可安全暴露于前端；
 * Secret Key 绝不进入前端代码。
 */
const PAYPAL_CLIENT_ID =
  'BAAdTwUxX8JBeHkQmX7BftuU7TtR27LIbLboiDnUcjuVQO3tSWocyWBIqgYuCSkCZhziQ7OINwsz1i_fRo';

export const CNY_PER_USD = 7.2;
/** 海外运费规则：商品满 $49 包邮，未满收 $12 */
export const FREE_SHIPPING_THRESHOLD_USD = 49;
export const SHIPPING_FEE_USD = 12;

export function cnyToUsd(cny: number): number {
  return Math.max(1, Math.round(cny / CNY_PER_USD)); // 整数美元定价，与页面显示一致
}

interface PayPalCheckoutButtonProps {
  /** 人民币合计 */
  totalCny: number;
  /** 精确美元合计（严选 .99 定价时传入，避免整数化偏差） */
  totalUsd?: number;
  /** 商品描述（英文，显示在 PayPal 结账页） */
  description?: string;
  /** 免邮优惠券生效时强制免邮（门槛按优惠后商品额判定，券可覆盖） */
  forceFreeShipping?: boolean;
  onSuccess: (details: { orderId: string; payerEmail: string; amountUsd: number; shippingAddress?: string }) => void;
  onError?: (message: string) => void;
}

declare global {
  interface Window {
    paypal?: any;
  }
}

let sdkPromise: Promise<any> | null = null;

function loadPayPalSdk(clientId: string): Promise<any> {
  if (window.paypal) return Promise.resolve(window.paypal);
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture`;
    script.async = true;
    script.onload = () => (window.paypal ? resolve(window.paypal) : reject(new Error('PayPal SDK 加载失败')));
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error('PayPal SDK 加载失败，请检查网络'));
    };
    document.head.appendChild(script);
  });
  return sdkPromise;
}

export function PayPalCheckoutButton({ totalCny, totalUsd, description, forceFreeShipping, onSuccess, onError }: PayPalCheckoutButtonProps) {
  const lang = useLang();
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const goodsUsd = totalUsd != null ? Math.round(totalUsd*100)/100 : cnyToUsd(totalCny);
  const shippingUsd = forceFreeShipping || goodsUsd >= FREE_SHIPPING_THRESHOLD_USD ? 0 : SHIPPING_FEE_USD;
  const amountUsd = Math.round((goodsUsd + shippingUsd) * 100) / 100;
  // 用 ref 保存最新金额与回调，避免按钮反复重渲染
  const amountRef = useRef(amountUsd);
  amountRef.current = amountUsd;
  const goodsRef = useRef(goodsUsd);
  goodsRef.current = goodsUsd;
  const callbacksRef = useRef({ onSuccess, onError, description });
  callbacksRef.current = { onSuccess, onError, description };

  useEffect(() => {
    let cancelled = false;
    loadPayPalSdk(PAYPAL_CLIENT_ID)
      .then((paypal) => {
        if (cancelled || !containerRef.current) return;
        containerRef.current.innerHTML = '';
        paypal
          .Buttons({
            style: { layout: 'vertical', color: 'gold', shape: 'pill', label: 'paypal' },
            createOrder: (_data: any, actions: any) =>
              actions.order.create({
                intent: 'CAPTURE',
                purchase_units: [
                  {
                    description: callbacksRef.current.description || 'UNIO AROMA order',
                    amount: {
                      currency_code: 'USD',
                      value: amountRef.current.toFixed(2),
                      breakdown: {
                        item_total: {
                          currency_code: 'USD',
                          value: goodsRef.current.toFixed(2),
                        },
                        shipping: {
                          currency_code: 'USD',
                          value: (amountRef.current - goodsRef.current).toFixed(2),
                        },
                      },
                    },
                  },
                ],
              }),
            onApprove: async (_data: any, actions: any) => {
              try {
                const details = await actions.order.capture();
                const ship = details.purchase_units?.[0]?.shipping;
                const addr = ship?.address || {};
                const shippingAddress = [ship?.name?.full_name, addr.address_line_1, addr.address_line_2,
                  addr.admin_area_2, addr.admin_area_1, addr.postal_code, addr.country_code]
                  .filter(Boolean).join(', ');
                callbacksRef.current.onSuccess({
                  orderId: details.id,
                  payerEmail: details.payer?.email_address || '',
                  amountUsd: amountRef.current,
                  shippingAddress: shippingAddress || undefined,
                });
              } catch (e: any) {
                callbacksRef.current.onError?.(document.documentElement.dataset.lang === 'en' ? 'PayPal could not confirm your payment — please try again or contact us' : 'PayPal 付款确认失败，请重试或联系我们');
              }
            },
            onError: (err: any) => {
              callbacksRef.current.onError?.(document.documentElement.dataset.lang === 'en' ? 'Something went wrong with PayPal checkout — please try again' : 'PayPal 结账出错，请重试');
            },
          })
          .render(containerRef.current)
          .then(() => {
            if (!cancelled) setStatus('ready');
          })
          .catch((e: any) => {
            if (!cancelled) {
              setStatus('error');
              callbacksRef.current.onError?.(document.documentElement.dataset.lang === 'en' ? 'The PayPal button failed to load — please refresh and try again' : 'PayPal 按钮加载失败，请刷新重试');
            }
          });
      })
      .catch((e) => {
        if (!cancelled) {
          setStatus('error');
          callbacksRef.current.onError?.(document.documentElement.dataset.lang === 'en' ? 'PayPal failed to load — please check your connection and try again' : 'PayPal 加载失败，请检查网络后重试');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      {status === 'loading' && (
        <p className="text-center text-xs text-slate-400 py-3">{t(lang, '正在加载 PayPal…', 'Loading PayPal…')}</p>
      )}
      {status === 'error' && (
        <p className="text-center text-xs text-red-500 py-3">{t(lang, 'PayPal 加载失败，请刷新页面重试', 'PayPal failed to load — please refresh and try again')}</p>
      )}
      <div ref={containerRef} className="min-h-[45px]" />
      <p className="text-center text-[11px] text-slate-400 mt-1">
        {t(lang, '商品', 'Items')} ${goodsUsd.toFixed(2)} + {t(lang, '运费', 'Shipping')} {shippingUsd === 0 ? t(lang, '包邮', 'Free') : `$${shippingUsd.toFixed(2)}`}
        {' '}= <span className="font-semibold text-[#2D2D2A]">${amountUsd.toFixed(2)} USD</span>
        {t(lang, `（满 $${FREE_SHIPPING_THRESHOLD_USD} 包邮）`, `(Free shipping on orders $${FREE_SHIPPING_THRESHOLD_USD})`)}
      </p>
    </div>
  );
}

import { useEffect, useState } from 'react';

/** 货币模式：USD 默认（国际贸易惯例）/ CNY。汇率与结账一致 ¥7.2=$1 */
export type Currency = 'USD' | 'CNY';
export const CNY_PER_USD = 7.2;

export function useCurrency(): Currency {
  const [cur, setCur] = useState<Currency>(() => {
    try {
      return (localStorage.getItem('unio_currency') as Currency) || 'USD';
    } catch {
      return 'USD';
    }
  });
  useEffect(() => {
    const el = document.documentElement;
    const sync = () => setCur((el.dataset.currency as Currency) || 'USD');
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(el, { attributes: true, attributeFilter: ['data-currency'] });
    return () => obs.disconnect();
  }, []);
  return cur;
}

/** 把 ¥580/5ml 这类价格串按货币模式显示 */
export function formatPrice(priceStr: string, cur: Currency): string {
  if (cur === 'CNY') return priceStr;
  const m = String(priceStr).match(/¥\s*([0-9.]+)\s*(\/.*)?/);
  if (!m) return priceStr;
  const usd = parseFloat(m[1]) / CNY_PER_USD;
  return `$${usd.toFixed(2)}${m[2] || ''}`;
}

/** 把人民币金额数值按货币模式显示（购物车合计等） */
export function formatAmount(cny: number, cur: Currency): string {
  return cur === 'CNY' ? `¥${cny.toFixed(2)}` : `$${(cny / CNY_PER_USD).toFixed(2)}`;
}

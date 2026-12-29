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
    const onEvent = (e: Event) => setCur(((e as CustomEvent).detail as Currency) || 'USD');
    window.addEventListener('unio-currency-change', onEvent);
    return () => { obs.disconnect(); window.removeEventListener('unio-currency-change', onEvent); };
  }, []);
  return cur;
}

/** 从价格串提取人民币金额：只认 ¥ 后的数字（规格 ml 在前时不误读）。
 *  解析不出返回 0，调用方据此拦截无价加购。 */
export function parseCnyPrice(priceStr: unknown): number {
  const m = String(priceStr ?? '').match(/[¥￥]\s*([0-9][0-9,]*\.?[0-9]*)/);
  return m ? parseFloat(m[1].replace(/,/g, '')) || 0 : 0;
}

/** 把 ¥580/5ml 这类价格串按货币模式显示；USD 模式下中文计量单位同步英译（¥428/件 → $59/each） */
export function formatPrice(priceStr: string, cur: Currency): string {
  if (cur === 'CNY') return priceStr;
  const m = String(priceStr).match(/¥\s*([0-9.]+)\s*(\/.*)?/);
  if (!m) return priceStr;
  const unit = (m[2] || '')
    .replace(/件/g, 'each')
    .replace(/套/g, 'set')
    .replace(/盒/g, 'box');
  return `$${usdInt(parseFloat(m[1]))}${unit}`;
}

/** 把人民币金额数值按货币模式显示（购物车合计等） */
export function formatAmount(cny: number, cur: Currency): string {
  return cur === 'CNY' ? `¥${Math.round(cny)}` : `$${usdInt(cny)}`;
}

/** 美元整数定价：¥7.2/$ 折算后四舍五入到整数美元（与 PayPal 实收一致） */
export function usdInt(cny: number): number {
  return Math.max(1, Math.round(cny / CNY_PER_USD));
}

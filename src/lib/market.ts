import type { Currency } from './useCurrency';

/**
 * 双市场（2026-12-29 双市场批，承接 07-dual-currency-markets.md）：
 * 一个商品库、一个库存池、两个市场面孔。市场是订单属性，下单锁定币种。
 * 识别优先级：手动切换 > 已存偏好 > IP 建议（只建议、永不强制/锁死）。
 */
export type Market = 'US' | 'CN';

export interface MarketConfig {
  market: Market;
  currency: Currency;
  /** 免邮门槛（本市场币种）；CN ¥299 为暂定值，文案须标注「暂定」待老板拍板 */
  freeShipThreshold: number;
  thresholdTentative: boolean;
  /** 未满门槛运费（本市场币种）；CN ¥86 为暂定值，文案须标注「暂定」 */
  shipFee: number | null;
}

export const MARKETS: Record<Market, MarketConfig> = {
  US: { market: 'US', currency: 'USD', freeShipThreshold: 49, thresholdTentative: false, shipFee: 12 },
  CN: { market: 'CN', currency: 'CNY', freeShipThreshold: 299, thresholdTentative: true, shipFee: 86 }, // 未满运费 ¥86 暂定，文案须标注
};

export const marketOfCurrency = (c: Currency): Market => (c === 'CNY' ? 'CN' : 'US');

const MANUAL_KEY = 'unio_market_manual';
const SUGGEST_DISMISS_KEY = 'unio_market_suggest_dismissed';

/** 用户是否手动选过市场（手动优先，IP 不再打扰） */
export function hasManualMarket(): boolean {
  try { return localStorage.getItem(MANUAL_KEY) === '1'; } catch { return false; }
}
export function markManualMarket(): void {
  try { localStorage.setItem(MANUAL_KEY, '1'); } catch { /* noop */ }
}
export function suggestionDismissed(): boolean {
  try { return sessionStorage.getItem(SUGGEST_DISMISS_KEY) === '1'; } catch { return false; }
}
export function dismissSuggestion(): void {
  try { sessionStorage.setItem(SUGGEST_DISMISS_KEY, '1'); } catch { /* noop */ }
}

/**
 * IP 地区建议：走本站 /api/geo（Vercel 边缘头 x-vercel-ip-country），
 * 不把访客 IP 交给第三方。失败/无国家返回 null，静默不打扰。
 * 只返回建议市场，调用方展示可关闭提示条，绝不自动切换。
 */
export async function fetchIpMarketSuggestion(): Promise<Market | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch('/api/geo', { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const country = String(data?.country || '').toUpperCase();
    if (!country) return null;
    return country === 'CN' ? 'CN' : 'US';
  } catch {
    return null;
  }
}

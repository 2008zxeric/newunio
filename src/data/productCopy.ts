import { useEffect, useState } from 'react';
import type { ProductEnFull } from './productEnFull';

/**
 * 详情六模块定稿文案按需加载（2026-12-17 性能批次）：
 * 中英全译共约 600KB 源码，此前随 data-catalog 首屏预载，
 * 美国访客在首页就要下载两套文案。改为打开详情时只加载当前语言，
 * 首页空闲时预取当前语言一份，点开详情通常已就绪。
 * 加载完成前详情各文案区块为空安全（组件对空 text 返回 null），
 * 购买栏/价格/规格不依赖文案，永不阻塞下单。
 */
export type ProductCopy = ProductEnFull;

const cache: Partial<Record<'en' | 'zh', Record<string, ProductCopy>>> = {};
const inflight: Partial<Record<'en' | 'zh', Promise<Record<string, ProductCopy>>>> = {};

export function loadProductCopy(lang: 'en' | 'zh'): Promise<Record<string, ProductCopy>> {
  if (cache[lang]) return Promise.resolve(cache[lang]!);
  if (!inflight[lang]) {
    inflight[lang] = (lang === 'en'
      ? import('./productEnFull').then((m) => m.PRODUCT_EN_FULL)
      : import('./productZhFull').then((m) => m.PRODUCT_ZH_FULL)
    ).then((data) => {
      cache[lang] = data as Record<string, ProductCopy>;
      return cache[lang]!;
    });
  }
  return inflight[lang]!;
}

/** 首页空闲预取：不抢首屏带宽，失败静默（详情打开时再加载） */
export function prefetchProductCopy(lang: 'en' | 'zh'): void {
  const run = () => { loadProductCopy(lang).catch(() => {}); };
  const ric = (window as any).requestIdleCallback as
    | ((cb: () => void, opts?: { timeout: number }) => void)
    | undefined;
  if (ric) ric(run, { timeout: 4000 });
  else setTimeout(run, 2500);
}

export function useProductCopy(lang: 'en' | 'zh', code: string | null): ProductCopy | undefined {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!code || cache[lang]) return;
    let alive = true;
    loadProductCopy(lang)
      .then(() => { if (alive) setTick((n) => n + 1); })
      .catch(() => {});
    return () => { alive = false; };
  }, [lang, code]);
  return code ? cache[lang]?.[code] : undefined;
}

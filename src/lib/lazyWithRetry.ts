import React from 'react';

// 懒加载 chunk 竞态修复：部署后旧页面引用旧 chunk 文件名会 404
// （Importing a module script failed），React.lazy 永久挂起/骨架卡住，刷新才好。
// 策略：单次 import 带超时（防网络挂起无限骨架）→ 失败自动重试一次
// （治瞬时网络抖动）→ 仍失败整页刷新一次拿新 chunk 清单（30s 防循环）
// → 刷新也被防循环拦下时抛错给 ErrorBoundary（人话重试），绝不无限挂起。
const IMPORT_TIMEOUT_MS = 12000;
const RELOAD_GUARD_MS = 30000;
const RELOAD_KEY = 'unio:chunk-reload';
// 防循环按 chunk 分开记账：此前全局共用一把锁，详情自动刷新后 30s 内
// 购物车 chunk 再 404 会被误判为循环、直接抛错整页崩（2026-12-29 实测）。
const guardKey = (name: string) => `${RELOAD_KEY}:${name}`;

/** 用户手动重试时清掉全部防循环标记，允许再次整页刷新拿新 chunk 清单。 */
export function clearChunkReloadGuards(): void {
  try {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith(RELOAD_KEY))
      .forEach((k) => sessionStorage.removeItem(k));
  } catch { /* noop */ }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error('模块加载超时，请检查网络后重试')), ms),
    ),
  ]);
}

/** 通用动态 import 重试：超时 + 自动重试一次；失败抛错由调用方兜底（不整页刷新）。 */
export async function importWithRetry<T>(factory: () => Promise<T>): Promise<T> {
  try {
    return await withTimeout(factory(), IMPORT_TIMEOUT_MS);
  } catch {
    await new Promise((r) => setTimeout(r, 600));
    return withTimeout(factory(), IMPORT_TIMEOUT_MS);
  }
}

export function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  name = 'app',
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      return await importWithRetry(factory);
    } catch (err) {
      const key = guardKey(name);
      const last = Number(sessionStorage.getItem(key) || 0);
      if (Date.now() - last > RELOAD_GUARD_MS) {
        sessionStorage.setItem(key, String(Date.now()));
        window.location.reload();
        // 刷新期间短暂挂起避免闪错误页；若刷新被浏览器拦截，
        // 8 秒后抛错进 ErrorBoundary 给人话重试，不无限骨架。
        return new Promise<{ default: T }>((_, reject) =>
          setTimeout(() => reject(err), 8000),
        );
      }
      throw err;
    }
  });
}

/** 空闲预载：首屏后空闲时预取 chunk，首次点击即开；省流量/慢网跳过，不拖首屏。 */
export function preloadOnIdle(factory: () => Promise<unknown>): void {
  try {
    const conn = (navigator as any).connection;
    if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType || '')) return;
  } catch { /* noop */ }
  const run = () => { importWithRetry(factory).catch(() => {}); };
  if ('requestIdleCallback' in window) {
    (window as any).requestIdleCallback(run, { timeout: 4000 });
  } else {
    setTimeout(run, 2500);
  }
}

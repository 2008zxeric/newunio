import React from 'react';

// 懒加载 chunk 竞态修复：部署后旧页面引用旧 chunk 文件名会 404，
// React.lazy 永久挂起/白屏，刷新才好。失败时自动整页刷新一次（防循环）。
export function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      return await factory();
    } catch (err) {
      const KEY = 'unio:chunk-reload';
      const last = Number(sessionStorage.getItem(KEY) || 0);
      if (Date.now() - last > 30000) {
        sessionStorage.setItem(KEY, String(Date.now()));
        window.location.reload();
        // 刷新期间挂起，避免闪现错误页
        return new Promise<{ default: T }>(() => {});
      }
      throw err;
    }
  });
}

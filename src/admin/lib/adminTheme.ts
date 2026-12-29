// 后台暗色模式（UX-6）：跟随系统 / 浅色 / 深色三档，localStorage 持久化。
// 只作用后台壳层（AdminLayout 加 .admin-dark），前台不强制。
import { useCallback, useEffect, useState } from 'react';

export type AdminThemeMode = 'system' | 'light' | 'dark';
const KEY = 'unio-admin-theme';

function readMode(): AdminThemeMode {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
  } catch { return 'system'; }
}
const systemDark = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

export function useAdminTheme() {
  const [mode, setMode] = useState<AdminThemeMode>(readMode);
  const [sysDark, setSysDark] = useState<boolean>(systemDark);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = (e: MediaQueryListEvent) => setSysDark(e.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);

  const dark = mode === 'dark' || (mode === 'system' && sysDark);

  const cycle = useCallback(() => {
    setMode(prev => {
      const next: AdminThemeMode = prev === 'system' ? 'light' : prev === 'light' ? 'dark' : 'system';
      try { localStorage.setItem(KEY, next); } catch { /* 隐私模式忽略 */ }
      return next;
    });
  }, []);

  return { mode, dark, cycle };
}
export const THEME_LABEL: Record<AdminThemeMode, string> = {
  system: '跟随系统', light: '浅色', dark: '深色',
};

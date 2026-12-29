import React, { Suspense, useMemo, useState } from 'react';
import { clearChunkReloadGuards, lazyWithRetry } from '../lib/lazyWithRetry';

// 抽屉/弹窗级 chunk 错误边界（2026-12-29 购物车实测修复）：
// 此前购物车等懒加载块只有整页 ErrorBoundary 兜底，chunk 404 且自动刷新
// 被防循环拦下时整页被错误页取代。React.lazy 还会缓存 rejected promise，
// 单纯重挂载不会重新 import——重试必须新建 lazy 实例。
// 本组件把失败关在抽屉内：页面状态保留，人话提示 + 再试一次（新建 lazy
// 重新拉 chunk）/ 刷新页面（清防循环标记整页拿新清单，购物车等已持久化
// 状态不丢）/ 先关闭。

class LocalBoundary extends React.Component<
  { children: React.ReactNode; fallback: (retry: () => void) => React.ReactNode; onRetry: () => void },
  { error: Error | null }
> {
  constructor(props: any) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('💥 ChunkBoundary caught:', error); }
  render() {
    if (this.state.error) return this.props.fallback(this.props.onRetry);
    return this.props.children;
  }
}

export function ChunkErrorCard({
  title, onRetry, onClose,
}: { title: string; onRetry: () => void; onClose?: () => void }) {
  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/35 px-4" role="alertdialog" aria-label={title}>
      <div className="w-full max-w-sm rounded-3xl bg-[#f6f2eb] p-6 text-center shadow-xl">
        <p className="text-base font-bold text-[#1A2E1A] mb-2">{title}没打开</p>
        <p className="text-sm text-[#7A6C55] mb-5">可能是网络波动或刚更新了版本。你的页面和购物车都还在，再试一次就好。</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button onClick={onRetry} className="px-5 min-h-[44px] rounded-full bg-[#1A2E1A] text-[#f6f2eb] text-sm font-bold active:scale-95 transition-transform">再试一次</button>
          <button
            onClick={() => { clearChunkReloadGuards(); window.location.reload(); }}
            className="px-5 min-h-[44px] rounded-full border border-[#d8cfbc] text-sm font-bold text-[#1A2E1A] active:scale-95 transition-transform"
          >刷新页面</button>
          {onClose && (
            <button onClick={onClose} className="px-5 min-h-[44px] rounded-full text-sm font-bold text-[#7A6C55] active:scale-95 transition-transform">先关闭</button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * 可重试懒加载：children 收到加载好的组件。
 * 失败只影响这一块；点「再试一次」新建 lazy 实例重新 import。
 */
export function RetryableLazy<T extends React.ComponentType<any>>({
  name, load, fallback, errorTitle, onClose, children,
}: {
  name: string;
  load: () => Promise<{ default: T }>;
  fallback: React.ReactNode;
  errorTitle: string;
  onClose?: () => void;
  children: (Comp: T) => React.ReactNode;
}) {
  const [attempt, setAttempt] = useState(0);
  const Comp = useMemo(
    () => lazyWithRetry(load, name),
    // attempt 变化即新建 lazy，绕开 React.lazy 对 rejected promise 的缓存
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [attempt],
  );
  return (
    <LocalBoundary
      key={attempt}
      onRetry={() => setAttempt((a) => a + 1)}
      fallback={(retry) => <ChunkErrorCard title={errorTitle} onRetry={retry} onClose={onClose} />}
    >
      <Suspense fallback={fallback}>{children(Comp as unknown as T)}</Suspense>
    </LocalBoundary>
  );
}

// Toast 通知系统 — 替代 alert()（UX-1：扩展撤销 action + token 收口）
// 设计 token 与 index.css @theme / adminTokens.ts 同源（深墨绿+琥珀金+暖米白）。
import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastOptions {
  duration?: number;
  /** 撤销/后续动作按钮，如「撤销」「查看前台」 */
  actionLabel?: string;
  onAction?: () => void;
}

interface Toast {
  id: number;
  type: ToastType;
  message: string;
  leaving: boolean;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastContextType {
  toast: (type: ToastType, message: string, durationOrOptions?: number | ToastOptions) => void;
  success: (message: string, options?: ToastOptions) => void;
  error: (message: string) => void;
  warning: (message: string) => void;
  info: (message: string) => void;
  /** 执行后 10 秒可撤销（上下架/改价/库存调整统一走这里） */
  undoable: (message: string, onUndo: () => void) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

export function useToast(): ToastContextType {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

let nextId = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const remove = useCallback((id: number) => {
    setToasts(prev => prev.map(t => t.id === id ? { ...t, leaving: true } : t));
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 200);
  }, []);

  const add = useCallback((type: ToastType, message: string, durationOrOptions?: number | ToastOptions) => {
    const options: ToastOptions = typeof durationOrOptions === 'number'
      ? { duration: durationOrOptions }
      : (durationOrOptions ?? {});
    const duration = options.duration ?? 3500;
    const id = ++nextId;
    setToasts(prev => [...prev.slice(-4), {
      id, type, message, leaving: false,
      actionLabel: options.actionLabel, onAction: options.onAction,
    }]);
    const timer = setTimeout(() => remove(id), duration);
    timersRef.current.set(id, timer);
  }, [remove]);

  const toast = add;
  const success = useCallback((msg: string, options?: ToastOptions) => add('success', msg, options), [add]);
  const error = useCallback((msg: string) => add('error', msg, 5000), [add]);
  const warn = useCallback((msg: string) => add('warning', msg), [add]);
  const info = useCallback((msg: string) => add('info', msg), [add]);
  const undoable = useCallback((msg: string, onUndo: () => void) => {
    add('success', msg, { duration: 10000, actionLabel: '撤销', onAction: onUndo });
  }, [add]);

  useEffect(() => {
    return () => { timersRef.current.forEach(t => clearTimeout(t)); };
  }, []);

  const icons: Record<ToastType, React.ReactNode> = {
    success: <CheckCircle size={18} className="text-ok shrink-0" />,
    error: <XCircle size={18} className="text-bad shrink-0" />,
    warning: <AlertTriangle size={18} className="text-warn shrink-0" />,
    info: <Info size={18} className="text-info shrink-0" />,
  };

  const bgColors: Record<ToastType, string> = {
    success: 'border-ok/25 bg-ok/5',
    error: 'border-bad/25 bg-bad/5',
    warning: 'border-warn/25 bg-warn/5',
    info: 'border-info/25 bg-info/5',
  };

  return (
    <ToastContext.Provider value={{ toast, success, error, warning: warn, info, undoable }}>
      {children}
      {/* Toast 容器 — 右下角；移动端抬高避开底部导航（含安全区） */}
      <div className="fixed right-4 lg:right-6 bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] lg:bottom-6 z-[100] flex flex-col-reverse gap-2 pointer-events-none">
        {toasts.map(t => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-card border shadow-card bg-paper toast-enter transition-all duration-200 max-w-sm ${bgColors[t.type]} ${t.leaving ? 'opacity-0 translate-x-4 scale-95' : 'opacity-100 translate-x-0 scale-100'}`}
          >
            {icons[t.type]}
            <span className="text-sm text-inktext flex-1 leading-snug">{t.message}</span>
            {t.actionLabel && t.onAction && (
              <button
                onClick={() => { t.onAction?.(); remove(t.id); }}
                className="shrink-0 px-2.5 py-1 rounded-control text-sm font-medium text-gold hover:bg-gold/10 transition-colors"
              >
                {t.actionLabel}
              </button>
            )}
            <button onClick={() => remove(t.id)} aria-label="关闭通知" className="shrink-0 p-1 hover:bg-ink/5 rounded-control transition-colors">
              <X size={14} className="text-muted" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

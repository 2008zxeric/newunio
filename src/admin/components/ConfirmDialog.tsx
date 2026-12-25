// 站内确认弹窗（UX-1 新增）— 替代原生 confirm()
// 用法：const confirm = useConfirm();
//       if (!(await confirm({ title: '删除此产品？', description: '此操作不可恢复。', confirmLabel: '删除', tone: 'danger' }))) return;
// 设计 token 与 index.css @theme / adminTokens.ts 同源（深墨绿+琥珀金+暖米白）。
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** danger：不可恢复/动钱类，确认按钮红色且默认焦点在「取消」 */
  tone?: 'default' | 'danger';
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within ConfirmProvider');
  return ctx;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  const confirm = useCallback<ConfirmFn>((opts) => {
    // 上一个未决弹窗直接按取消结算，避免 Promise 悬空
    resolverRef.current?.(false);
    setOptions(opts);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const settle = useCallback((value: boolean) => {
    resolverRef.current?.(value);
    resolverRef.current = null;
    setOptions(null);
  }, []);

  // 打开时聚焦：危险操作默认落在「取消」，防回车误触
  useEffect(() => {
    if (!options) return;
    const target = options.tone === 'danger' ? cancelBtnRef.current : confirmBtnRef.current;
    target?.focus();
  }, [options]);

  useEffect(() => {
    if (!options) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') settle(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [options, settle]);

  const danger = options?.tone === 'danger';

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {options && (
        <div
          className="dialog-overlay-enter fixed inset-0 z-[200] flex items-center justify-center bg-ink/40 backdrop-blur-sm px-4"
          onClick={() => settle(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label={options.title}
            className="dialog-pop-enter w-full max-w-sm rounded-card bg-paper p-6 shadow-dialog border border-line"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-control flex items-center justify-center shrink-0 ${
                  danger ? 'bg-bad/10 text-bad' : 'bg-gold/10 text-gold'
                }`}
              >
                {danger ? <AlertTriangle size={20} /> : <HelpCircle size={20} />}
              </div>
              <div className="min-w-0">
                <h3 className="font-semibold text-inktext leading-snug">{options.title}</h3>
                {options.description && (
                  <p className="mt-1 text-sm text-muted leading-relaxed">{options.description}</p>
                )}
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <button
                ref={cancelBtnRef}
                onClick={() => settle(false)}
                className="flex-1 py-2.5 rounded-control border border-line text-sm text-muted hover:bg-cream transition-colors"
              >
                {options.cancelLabel ?? '取消'}
              </button>
              <button
                ref={confirmBtnRef}
                onClick={() => settle(true)}
                className={`flex-1 py-2.5 rounded-control text-sm font-medium text-white transition-colors ${
                  danger ? 'bg-bad hover:bg-bad/90' : 'bg-ink hover:bg-ink-soft'
                }`}
              >
                {options.confirmLabel ?? '确认'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

// 长尾页统一空状态（UX-6）：发生了什么 + 下一步，不只写「暂无数据」。
import React from 'react';
import { Inbox } from 'lucide-react';

export const EmptyState: React.FC<{
  title: string;
  hint?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}> = ({ title, hint, action, icon }) => (
  <div className="flex flex-col items-center justify-center text-center px-4 py-14 rounded-card bg-paper border border-line">
    <div className="text-muted/50 mb-3" aria-hidden="true">{icon ?? <Inbox size={36} />}</div>
    <p className="text-sm font-semibold text-inktext">{title}</p>
    {hint && <p className="text-xs text-muted mt-1.5 max-w-sm leading-relaxed">{hint}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

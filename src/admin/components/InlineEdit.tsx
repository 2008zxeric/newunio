// 行内编辑单元格（UX-3）：点击即编、回车/失焦保存、Esc 取消。
// 保存由父级执行（乐观更新+失败回滚+审计+撤销 toast）；本组件只管输入态与校验。
import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, Pencil } from 'lucide-react';
import { adminTokens } from '../lib/adminTokens';

interface InlineNumberProps {
  value: number | null | undefined;
  /** 显示前缀，如 ¥ */
  prefix?: string;
  /** 显示后缀，如 /10ml、件 */
  suffix?: string;
  /** 允许为 0（库存）；价格不允许 */
  allowZero?: boolean;
  /** 整数（库存件数） */
  integer?: boolean;
  disabled?: boolean;
  ariaLabel: string;
  /** 空值占位，如「缺价 · 点此填」 */
  emptyLabel?: string;
  /** 0 值标红（库存为 0 也要看见） */
  zeroDanger?: boolean;
  onSave: (next: number) => Promise<void>;
}

export function InlineNumber({
  value, prefix = '', suffix = '', allowZero = false, integer = false,
  disabled = false, ariaLabel, emptyLabel = '—', zeroDanger = false, onSave,
}: InlineNumberProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef(false);

  useEffect(() => {
    if (editing) { inputRef.current?.focus(); inputRef.current?.select(); }
  }, [editing]);

  const current = value == null ? null : Number(value);

  const start = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled || saving) return;
    cancelRef.current = false;
    setInvalid(false);
    setDraft(current == null ? '' : String(current));
    setEditing(true);
  };

  const commit = async () => {
    if (cancelRef.current) { setEditing(false); return; }
    const next = Number(draft);
    const bad = draft.trim() === '' || Number.isNaN(next) || next < 0
      || (!allowZero && next <= 0) || (integer && !Number.isInteger(next));
    if (bad) { setInvalid(true); inputRef.current?.focus(); return; }
    if (current != null && next === current) { setEditing(false); return; }
    setSaving(true);
    try {
      await onSave(next);
      setEditing(false);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 1600);
    } catch {
      // 父级已回滚并 toast 人话错误；保留输入让运营改完再存
      setInvalid(true);
      inputRef.current?.focus();
      inputRef.current?.select();
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <span className="inline-flex items-center gap-1" onClick={e => e.stopPropagation()}>
        {prefix && <span className="text-xs" style={{ color: adminTokens.muted }}>{prefix}</span>}
        <input
          ref={inputRef}
          type="number"
          inputMode="decimal"
          step={integer ? 1 : '0.01'}
          min={0}
          value={draft}
          disabled={saving}
          aria-label={ariaLabel}
          aria-invalid={invalid}
          onChange={e => { setDraft(e.target.value); setInvalid(false); }}
          onKeyDown={e => {
            if (e.key === 'Enter') { e.preventDefault(); void commit(); }
            if (e.key === 'Escape') { cancelRef.current = true; setEditing(false); }
          }}
          onBlur={() => { if (!saving) void commit(); }}
          className="w-20 px-1.5 py-1 text-sm rounded-md border bg-white tabular-nums focus:outline-none"
          style={{ borderColor: invalid ? adminTokens.danger : adminTokens.amber, color: adminTokens.text }}
        />
        {suffix && <span className="text-xs" style={{ color: adminTokens.muted }}>{suffix}</span>}
        {saving && <Loader2 size={13} className="animate-spin" style={{ color: adminTokens.muted }} />}
        {invalid && !saving && (
          <span className="text-[11px]" style={{ color: adminTokens.danger }}>
            {allowZero ? '填 ≥0 的数' : '填大于 0 的数'}
          </span>
        )}
      </span>
    );
  }

  const isEmpty = current == null || (!allowZero && current <= 0);
  const danger = zeroDanger && (current == null || current <= 0);
  return (
    <button
      type="button"
      onClick={start}
      disabled={disabled}
      aria-label={`${ariaLabel}（点击编辑）`}
      title={disabled ? undefined : '点击编辑，回车保存'}
      className="group/inline inline-flex items-center gap-1 px-1.5 py-1 -mx-1.5 rounded-md text-sm tabular-nums transition-colors hover:bg-[#faf7f2] disabled:cursor-default disabled:hover:bg-transparent"
      style={{ color: isEmpty || danger ? adminTokens.danger : adminTokens.text, fontWeight: isEmpty ? 500 : 600 }}
    >
      {isEmpty
        ? <span className="text-xs">{emptyLabel}</span>
        : <>{prefix}{current}{suffix && <span className="text-xs font-normal" style={{ color: adminTokens.muted }}>{suffix}</span>}</>}
      {justSaved
        ? <Check size={13} style={{ color: adminTokens.success }} />
        : !disabled && <Pencil size={11} className="opacity-40 group-hover/inline:opacity-80" style={{ color: adminTokens.muted }} />}
    </button>
  );
}

interface InlineTextProps {
  value: string | null | undefined;
  disabled?: boolean;
  ariaLabel: string;
  emptyLabel?: string;
  placeholder?: string;
  /** 空值用弱色而非红色（备注类可选字段） */
  mutedEmpty?: boolean;
  maxLength?: number;
  onSave: (next: string) => Promise<void>;
}

/** 文本行内编辑（英文名/编码/主图 URL 等待关注修复字段） */
export function InlineText({ value, disabled = false, ariaLabel, emptyLabel = '—', placeholder, mutedEmpty = false, maxLength, onSave }: InlineTextProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef(false);

  useEffect(() => { if (editing) { inputRef.current?.focus(); inputRef.current?.select(); } }, [editing]);

  const commit = async () => {
    if (cancelRef.current) { setEditing(false); return; }
    const next = draft.trim();
    if (next === (value ?? '')) { setEditing(false); return; }
    setSaving(true);
    try { await onSave(next); setEditing(false); }
    catch { inputRef.current?.focus(); }
    finally { setSaving(false); }
  };

  if (editing) {
    return (
      <span className="inline-flex items-center gap-1 w-full" onClick={e => e.stopPropagation()}>
        <input
          ref={inputRef}
          type="text"
          value={draft}
          disabled={saving}
          placeholder={placeholder}
          maxLength={maxLength}
          aria-label={ariaLabel}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') { e.preventDefault(); void commit(); }
            if (e.key === 'Escape') { cancelRef.current = true; setEditing(false); }
          }}
          onBlur={() => { if (!saving) void commit(); }}
          className="flex-1 min-w-0 px-2 py-1.5 text-sm rounded-md border bg-white focus:outline-none"
          style={{ borderColor: adminTokens.amber, color: adminTokens.text }}
        />
        {saving && <Loader2 size={13} className="animate-spin" style={{ color: adminTokens.muted }} />}
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={`${ariaLabel}（点击编辑）`}
      title={disabled ? (value || undefined) : (value ? `${value}\n点击编辑，回车保存` : '点击编辑，回车保存')}
      onClick={e => { e.stopPropagation(); if (!disabled) { cancelRef.current = false; setDraft(value ?? ''); setEditing(true); } }}
      className="group/inline inline-flex items-center gap-1 px-1.5 py-1 -mx-1.5 rounded-md text-sm text-left transition-colors hover:bg-[#faf7f2] disabled:cursor-default max-w-full"
      style={{ color: value ? adminTokens.text : (mutedEmpty ? adminTokens.muted : adminTokens.danger) }}
    >
      <span className="truncate">{value || emptyLabel}</span>
      {!disabled && <Pencil size={11} className="opacity-40 group-hover/inline:opacity-80 flex-shrink-0" style={{ color: adminTokens.muted }} />}
    </button>
  );
}

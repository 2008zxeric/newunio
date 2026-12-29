// ⌘K 全局命令面板 + 快捷键（UX-5）：搜商品 / 订单 / 页面，键盘上下+回车。
// 快捷键：⌘K/Ctrl+K 面板；g p/o/i/d 跳商品/订单/库存/工作台；n 新建商品；? 速查。
// 输入框内不触发序列键（⌘K 与 Esc 除外）。
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Package, ClipboardList, LayoutGrid, X, CornerDownLeft } from 'lucide-react';
import { productService } from '../../lib/dataService';
import { supabase } from '../../lib/supabase';
import type { Product } from '../../lib/database.types';

export interface PalettePage {
  path: string;
  label: string;
}

interface PaletteItem {
  kind: 'product' | 'order' | 'page';
  id: string;
  title: string;
  subtitle: string;
  path: string;
}

interface OrderRow {
  id: string;
  status?: string;
  total?: number;
  buyer_email?: string | null;
  recipient_name?: string | null;
  note?: string | null;
  created_at?: string;
}

const SHORTCUTS: [string, string][] = [
  ['⌘K / Ctrl+K', '打开全局搜索（商品 / 订单 / 页面）'],
  ['↑ ↓ + 回车', '面板内选择并打开'],
  ['g 然后 p', '跳商品管理'],
  ['g 然后 o', '跳订单管理'],
  ['g 然后 i', '跳库存利润'],
  ['g 然后 d', '跳工作台'],
  ['n', '新建商品（引导上架）'],
  ['?', '快捷键速查'],
  ['Esc', '关闭面板 / 弹窗'],
];

function isTypingTarget(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  if (!t) return false;
  return t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable;
}

export default function CommandPalette({ pages }: { pages: PalettePage[] }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const gPendingRef = useRef<number>(0);

  const loadData = useCallback(async () => {
    if (loaded) return;
    setLoaded(true);
    try {
      const [prods, orderRes] = await Promise.all([
        productService.getAll().catch(() => [] as Product[]),
        supabase.from('orders')
          .select('id, status, total, buyer_email, recipient_name, note, created_at')
          .order('created_at', { ascending: false })
          .limit(200),
      ]);
      setProducts(prods);
      setOrders((orderRes.data || []) as OrderRow[]);
    } catch { /* 面板降级为只搜页面 */ }
  }, [loaded]);

  const openPalette = useCallback(() => {
    setOpen(true);
    setQuery('');
    setActiveIndex(0);
    void loadData();
  }, [loadData]);

  // 顶栏/移动端入口通过自定义事件打开
  useEffect(() => {
    const onOpen = () => openPalette();
    window.addEventListener('unio:open-command-palette', onOpen);
    return () => window.removeEventListener('unio:open-command-palette', onOpen);
  }, [openPalette]);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 30);
      return () => clearTimeout(t);
    }
  }, [open]);

  // 全局快捷键
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) setOpen(false); else openPalette();
        return;
      }
      if (e.key === 'Escape') {
        setOpen(false);
        setHelpOpen(false);
        return;
      }
      if (open || helpOpen || isTypingTarget(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      const now = Date.now();
      if (e.key === 'g') { gPendingRef.current = now; return; }
      if (now - gPendingRef.current < 800) {
        const target: Record<string, string> = {
          p: '/admin/products', o: '/admin/orders', i: '/admin/inventory', d: '/admin',
        };
        if (target[e.key]) {
          e.preventDefault();
          gPendingRef.current = 0;
          navigate(target[e.key]);
          return;
        }
      }
      if (e.key === 'n') { e.preventDefault(); navigate('/admin/products/wizard'); }
      if (e.key === '?') { e.preventDefault(); setHelpOpen(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, helpOpen, openPalette, navigate]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const pageItems: PaletteItem[] = pages
      .filter(p => !q || p.label.toLowerCase().includes(q) || p.path.includes(q))
      .map(p => ({ kind: 'page', id: p.path, title: p.label, subtitle: p.path, path: p.path }));
    if (!q) return pageItems.slice(0, 12);
    const productItems: PaletteItem[] = products
      .filter(p => [p.name_cn, p.display_name, p.name_en, p.code]
        .some(v => v && v.toLowerCase().includes(q)))
      .slice(0, 8)
      .map(p => ({
        kind: 'product', id: p.id,
        title: p.display_name || p.name_cn,
        subtitle: `${p.code || '无编码'} · ${p.name_en || ''} · ${p.is_active ? '在售' : '已下架'}`,
        path: `/admin/products?q=${encodeURIComponent(p.code || p.name_cn)}`,
      }));
    const orderItems: PaletteItem[] = orders
      .filter(o => [o.id, o.buyer_email, o.recipient_name, o.note]
        .some(v => v && String(v).toLowerCase().includes(q)))
      .slice(0, 8)
      .map(o => ({
        kind: 'order', id: o.id,
        title: `订单 ${o.id.slice(0, 8)}…`,
        subtitle: `${o.recipient_name || o.buyer_email || ''} · ${o.status || ''}${o.total != null ? ` · ${o.total}` : ''}`,
        path: `/admin/orders?q=${encodeURIComponent(o.id)}`,
      }));
    return [...productItems, ...orderItems, ...pageItems.slice(0, 6)];
  }, [query, pages, products, orders]);

  useEffect(() => { setActiveIndex(0); }, [query]);

  const choose = (item: PaletteItem | undefined) => {
    if (!item) return;
    setOpen(false);
    navigate(item.path);
  };

  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(i => Math.min(items.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(i => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(items[activeIndex]);
    }
  };

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const kindIcon = (kind: PaletteItem['kind']) =>
    kind === 'product' ? <Package size={16} /> : kind === 'order' ? <ClipboardList size={16} /> : <LayoutGrid size={16} />;
  const kindLabel = (kind: PaletteItem['kind']) =>
    kind === 'product' ? '商品' : kind === 'order' ? '订单' : '页面';

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-sm flex items-start justify-center px-3 pt-[12vh]"
          onClick={() => setOpen(false)} role="dialog" aria-modal="true" aria-label="全局搜索">
          <div className="w-full max-w-xl bg-paper rounded-card shadow-dialog border border-line overflow-hidden"
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-2.5 px-4 border-b border-line">
              <Search size={18} className="text-muted shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={onInputKey}
                placeholder="搜商品名 / 编码 / 订单号 / 邮箱 / 页面…"
                aria-label="全局搜索输入"
                className="flex-1 py-3.5 bg-transparent outline-none text-sm text-inktext placeholder:text-muted"
              />
              <kbd className="text-[10px] px-1.5 py-0.5 rounded border border-line text-muted">Esc</kbd>
              <button onClick={() => setOpen(false)} aria-label="关闭搜索" className="text-muted hover:text-ink">
                <X size={16} />
              </button>
            </div>
            <ul ref={listRef} className="max-h-[50vh] overflow-y-auto py-1.5" role="listbox" aria-label="搜索结果">
              {items.length === 0 && (
                <li className="px-4 py-6 text-center text-sm text-muted">
                  没有匹配结果，换个关键词试试
                </li>
              )}
              {items.map((item, i) => (
                <li key={`${item.kind}:${item.id}`} data-index={i}>
                  <button
                    onClick={() => choose(item)}
                    onMouseEnter={() => setActiveIndex(i)}
                    role="option"
                    aria-selected={i === activeIndex}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                      i === activeIndex ? 'bg-ink/5' : ''
                    }`}
                  >
                    <span className={i === activeIndex ? 'text-gold' : 'text-muted'}>{kindIcon(item.kind)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-inktext truncate">{item.title}</span>
                      <span className="block text-xs text-muted truncate">{item.subtitle}</span>
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-ink/5 text-muted shrink-0">
                      {kindLabel(item.kind)}
                    </span>
                    {i === activeIndex && <CornerDownLeft size={13} className="text-muted shrink-0" />}
                  </button>
                </li>
              ))}
            </ul>
            <div className="px-4 py-2 border-t border-line text-[11px] text-muted flex gap-3">
              <span>↑↓ 选择</span><span>回车打开</span><span>查单 ≤2 步</span>
            </div>
          </div>
        </div>
      )}

      {helpOpen && (
        <div className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-sm flex items-center justify-center px-3"
          onClick={() => setHelpOpen(false)} role="dialog" aria-modal="true" aria-label="快捷键速查">
          <div className="w-full max-w-sm bg-paper rounded-card shadow-dialog border border-line p-5"
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-ink">快捷键速查</h3>
              <button onClick={() => setHelpOpen(false)} aria-label="关闭速查" className="text-muted hover:text-ink">
                <X size={16} />
              </button>
            </div>
            <ul className="space-y-2.5">
              {SHORTCUTS.map(([key, desc]) => (
                <li key={key} className="flex items-center justify-between gap-4 text-sm">
                  <span className="text-muted">{desc}</span>
                  <kbd className="px-2 py-0.5 rounded border border-line bg-cream text-xs font-mono text-ink shrink-0">{key}</kbd>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}

export function openCommandPalette() {
  window.dispatchEvent(new Event('unio:open-command-palette'));
}

import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { useConfirm } from '../components/ConfirmDialog';
import {
  Plus, Search, Edit2, Trash2,
  Upload, ChevronDown, ChevronUp, ChevronRight,
  Package, ToggleLeft, ToggleRight, X, Zap, FileSpreadsheet,
  Clock, Settings2, Star, Globe, MapPin, Check,
  Box, TrendingUp, ShoppingCart, DollarSign, AlertCircle,
  Calendar, BarChart3, ArrowDownLeft, ArrowUpRight, Receipt,
  Filter, Download, Eye, ExternalLink, Save, Image as ImageIcon,
  ArrowLeft, Anchor, Link2, Lock,
} from 'lucide-react';
import { productService, seriesService, countryService, peekAdminCache } from '../../lib/dataService';
import type { Product, Series, Country, SubCategory, SeriesCode } from '../../lib/database.types';
import { SERIES_INFO, SUB_CATEGORY_LABELS } from '../../lib/database.types';
import { useAuth, writeAuditLog } from '../../lib/auth';
import { useAdminPreview } from '../AdminPreviewContext';
import ProfitReportView from '../components/ProfitReportView';
import { Perm } from '../components/PermissionGuard';
import { adminTokens } from '../lib/adminTokens';
import { productIssues, needsAttention, needsStockNotice, blockingIssues, primaryPriceField, PRICE_FIELDS, PRICE_FIELD_LABELS, type PriceField } from '../lib/productAttention';
import { InlineNumber, InlineText } from '../components/InlineEdit';
import AttentionQueue from '../components/AttentionQueue';
import { Copy } from 'lucide-react';

import { ProductEditFormV4, emptyForm, genTempId, todayStr, CATEGORY_SERIES_MAP, CATEGORY_TO_ELEMENT, type ProductForm } from './ProductEditForm';

// ============================================
// 主页面组件 — 列表优先 + 利润报表
// ============================================

export default function AdminProducts() {
  const [searchParams] = useSearchParams();
  const { user, hasPermission } = useAuth();
  const { success, error, warning, info, undoable } = useToast();
  const confirmDialog = useConfirm();
  const { setPreviewUrl } = useAdminPreview();
  const [products, setProducts] = useState<Product[]>(() => peekAdminCache<Product[]>('products:all') || []);
  const [series, setSeries] = useState<Series[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);
  const [loading, setLoading] = useState(() => !peekAdminCache('products:all'));

  // 权限标记
  const canEdit = hasPermission('edit_products');
  const canToggle = hasPermission('toggle_product_status');

  // 搜索 & 筛选
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSeriesCode, setFilterSeriesCode] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [filterCategory, setFilterCategory] = useState('');

  // 视图模式：list / create / edit / report
  const [viewMode, setViewMode] = useState<'list' | 'create' | 'edit' | 'report'>('list');

  // 编辑状态
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [showDetailId, setShowDetailId] = useState<string | null>(null);
  const [showBatchImport, setShowBatchImport] = useState(false);

  // ---- P0 第二批：多选 / 待关注 / 批量操作 / 导入预览 / 撤销 ----
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [attentionOnly, setAttentionOnly] = useState(searchParams.get('attention') === '1');
  const [stockNoticeOnly, setStockNoticeOnly] = useState(searchParams.get('attention') === 'stock');
  const [batchBusy, setBatchBusy] = useState(false);
  const [undoBanner, setUndoBanner] = useState<{ text: string; undo: () => Promise<void> } | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [priceModalOpen, setPriceModalOpen] = useState(false);
  const [priceMode, setPriceMode] = useState<'percent' | 'fixed'>('percent');
  const [priceValue, setPriceValue] = useState('');
  const [priceField, setPriceField] = useState<'all' | PriceField>('all');
  const [priceExcluded, setPriceExcluded] = useState<Set<string>>(new Set());
  const [importRows, setImportRows] = useState<{ record: Partial<Product>; errors: string[]; label: string }[] | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  // 待关注队列模式：快照 id 顺序逐款处理，商品数据取最新 products
  const [queueIds, setQueueIds] = useState<string[] | null>(null);
  const [queueIndex, setQueueIndex] = useState(0);
  const [queueBusy, setQueueBusy] = useState(false);

  const showUndo = (text: string, undo: () => Promise<void>) => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndoBanner({ text, undo });
    undoTimer.current = setTimeout(() => setUndoBanner(null), 10000);
  };
  const toggleSelect = (id: string) => setSelectedIds(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  // 导出 CSV（当前筛选结果）
  const exportCsv = () => {
    const rows = products;
    const headers = ['编码', '中文名', '英文名', '系列', '五行', '分组', '规格', '价格', '产地', '库存', '状态', '科学名'];
    const lines = rows.map((p) => [
      p.code, p.name_cn, p.name_en, p.series_code, p.element || '', p.group_name || '',
      p.specification || '', (p.price_10ml ?? p.price_30ml ?? p.price_5ml ?? ''), p.origin || '', p.stock_quantity ?? 0,
      p.is_active ? '上架' : '下架', p.scientific_name || ''
    ].join(','));
    const csv = '\uFEFF' + [headers.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `UNIO-产品清单-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  // 折叠控制：记录展开的系列code（默认全部折叠）
  const [expandedSeries, setExpandedSeries] = useState<Set<string>>(new Set());
  const [showAllGroups, setShowAllGroups] = useState<Set<string>>(new Set()); // 性能：每组先渲染 40 行
  // 浮动快捷按钮状态
  const [floatingSearchOpen, setFloatingSearchOpen] = useState(false);
  const [floatingMenuOpen, setFloatingMenuOpen] = useState(false);

  // 从看板待办带 ?attention=1 跳转：只看待关注商品并展开全部系列
  useEffect(() => {
    if (searchParams.get('attention') === '1') {
      setAttentionOnly(true);
      setStockNoticeOnly(false);
      setExpandedSeries(new Set(['yuan', 'he', 'sheng', 'jing']));
    }
    if (searchParams.get('attention') === 'stock') {
      setStockNoticeOnly(true);
      setAttentionOnly(false);
      setExpandedSeries(new Set(['yuan', 'he', 'sheng', 'jing']));
    }
  }, [searchParams]);

  // 从 Dashboard 带 ?import=true 跳转时自动展开批量导入
  useEffect(() => {
    if (searchParams.get('import') === 'true') {
      setShowBatchImport(true);
      // 清理 URL 参数
      const url = new URL(window.location.href);
      url.searchParams.delete('import');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  }, [searchParams]);

  // ---- 加载数据 ----
  // 各数据源独立加载，互不阻塞（避免一个挂了全完）
  const loadData = useCallback(async () => {
    // 有缓存先渲染不骨架；三路并行（原串行等三轮往返），服务层 SWR 去重
    if (!peekAdminCache('products:all')) setLoading(true);
    try {
      await Promise.all([
        productService.getAll().then(setProducts).catch((e) => console.error('产品加载失败:', e)),
        seriesService.getAllWithInactive().then(setSeries).catch((e) => console.warn('系列加载失败:', e)),
        countryService.getAll().then(setCountries).catch((e) => console.warn('国家加载失败:', e)),
      ]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // 过滤
  const filtered = useMemo(() => products.filter(p => {
    const q = searchQuery.toLowerCase().trim();
    const matchSearch = !q ||
      p.name_cn.includes(q) ||
      (p.name_en && p.name_en.toLowerCase().includes(q)) ||
      (p.code && p.code.toLowerCase().includes(q)) ||
      (p.origin && p.origin.includes(q));
    const matchSeries = !filterSeriesCode || p.series?.code === filterSeriesCode || p.series_code === filterSeriesCode;
    const matchStatus = filterStatus === 'all' || (filterStatus === 'active' ? p.is_active : !p.is_active);
    const matchCategory = !filterCategory || p.category === filterCategory;
    const matchAttention = (!attentionOnly || needsAttention(p)) && (!stockNoticeOnly || needsStockNotice(p));
    return matchSearch && matchSeries && matchStatus && matchCategory && matchAttention;
  }), [products, searchQuery, filterSeriesCode, filterStatus, filterCategory, attentionOnly, stockNoticeOnly]);

  const attentionCount = useMemo(() => products.filter(needsAttention).length, [products]);
  const stockNoticeCount = useMemo(() => products.filter(needsStockNotice).length, [products]);
  const selectedProducts = useMemo(() => products.filter(p => selectedIds.has(p.id)), [products, selectedIds]);

  // 从 countries.product_ids 反查：每个产品被哪些国家绑定（只读展示用）
  const productBoundCountries = useMemo(() => {
    const map: Record<string, string[]> = {};  // productId -> [countryName, ...]
    countries.forEach(c => {
      const ids: string[] = Array.isArray((c as any).product_ids) ? (c as any).product_ids : [];
      ids.forEach(pid => {
        if (!map[pid]) map[pid] = [];
        map[pid].push(c.name_cn);
      });
    });
    return map;
  }, [countries]);

  const toggleSeriesExpand = (code: string) => {
    setExpandedSeries(prev => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code); else next.add(code);
      return next;
    });
  };

  const toggleAllSeries = () => {
    if (expandedSeries.size === 4) {
      setExpandedSeries(new Set());
    } else {
      setExpandedSeries(new Set(['yuan', 'he', 'sheng', 'jing']));
      setFilterSeriesCode('');
      setFilterCategory('');
      setSearchQuery('');
      setFilterStatus('all');
    }
  };

  // 点击筛选栏系列标签：用 code 做过滤，不依赖 series.id
  const handleSeriesFilter = (seriesCode: string) => {
    const newFilter = filterSeriesCode === seriesCode ? '' : seriesCode;
    setFilterSeriesCode(newFilter);
    setFilterCategory('');
    // 自动展开该系列
    if (newFilter) {
      setExpandedSeries(prev => {
        const next = new Set(prev);
        next.add(newFilter);
        return next;
      });
    }
  };

  // 按系列分组（双保险：优先 series.code，兜底 series_code）
  const groupedProducts = useMemo(() => {
    const groups: { code: string; name: string; label: string; color: string; products: Product[] }[] = [];
    const seriesOrder = [
      { code: 'yuan', name: '元·单方', label: '元境生存原力', color: adminTokens.amber },
      { code: 'he',   name: '合·复方', label: '科学频率重构', color: adminTokens.ink },
      { code: 'sheng', name: '生·纯露', label: '植物生命之水', color: adminTokens.inkSoft },
      { code: 'jing', name: '香·空间', label: '极简芳香美学', color: adminTokens.goldSoft },
    ];
    for (const s of seriesOrder) {
      const items = filtered.filter(p =>
        p.series?.code === s.code || p.series_code === s.code
      );
      groups.push({ ...s, products: items });
    }
    return groups;
  }, [filtered]);

  const stats = useMemo(() => ({
    total: products.length,
    active: products.filter(p => p.is_active).length,
    inactive: products.filter(p => !p.is_active).length,
    filtered: filtered.length,
    // 汇总统计
    totalRevenue: products.reduce((sum, p) => sum + (Number(p.total_revenue) || 0), 0),
    totalProfit: products.reduce((sum, p) => sum + (Number(p.total_profit) || 0), 0),
    totalCost: products.reduce((sum, p) => sum + (Number(p.total_cost) || 0), 0),
  }), [products, filtered]);

  // ---- 操作 ----
  const startCreate = () => {
    setViewMode('create');
    setEditingId(null);
    setForm(emptyForm());
    setPreviewUrl(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  // 看板「添加产品」直达新建表单（?new=1）
  useEffect(() => {
    if (searchParams.get('new') === '1') startCreate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startEdit = async (input: Product) => {
    // 列表为轻量列：编辑前按 id 拉全量字段，防止表单空值覆盖长文本/累计字段
    const product = (await productService.getById(input.id).catch(() => null)) || input;
    setViewMode('edit');
    setEditingId(product.id);
    // 更新全局预览链接
    setPreviewUrl(
      `https://unioaroma.com/#${btoa(JSON.stringify({ v: 'product', p: { productId: product.id } }))}`
    );

    // 从产品字段反推流水账（首次编辑时初始化空数组）
    setForm({
      display_name: product.display_name || product.name_cn || '',
      name_cn: product.name_cn || '',
      name_en: product.name_en || '',
      scientific_name: product.scientific_name || '',
      category: product.category || '',
      image_url: product.image_url || '',

      element: product.element || CATEGORY_TO_ELEMENT[product.category || ''] || '',
      origin: product.origin || '',
      extraction_method: product.extraction_method || '',
      short_desc: product.short_desc || '',
      description: product.description || '',

      // 定价
      price_5ml: String(product.price_5ml ?? ''),
      price_10ml: String(product.price_10ml ?? ''),
      price_15ml: String(product.price_15ml ?? ''),
      price_30ml: String(product.price_30ml ?? ''),
      price_50ml: String(product.price_50ml ?? ''),
      price_100ml: String(product.price_100ml ?? ''),
      price_piece: '',

      // 流水账（从已有累计值反初始化一条记录，如果有的话）
      inboundRecords: (product.total_inbound_ml && Number(product.total_inbound_ml) > 0) ? [{
        id: genTempId(), date: todayStr(), size: '100ml', qty: 1,
        unitPrice: Number(product.total_cost) || 0, supplier: product.supplier_code || '',
        totalMl: Number(product.total_inbound_ml) || 0,
        totalCost: Number(product.total_cost) || 0,
      }] : [],
      salesRecords: [],
      otherCosts: [],

      // 累计
      total_inbound_ml: String(product.total_inbound_ml ?? 0),
      total_sales_ml: String(product.total_sales_ml ?? 0),
      remaining_ml: String(product.remaining_ml ?? 0),
      total_cost: String(product.total_cost ?? 0),
      total_revenue: String(product.total_revenue ?? 0),
      total_profit: String(product.total_profit ?? 0),

      code: product.code || '',
      benefits: Array.isArray(product.benefits) ? product.benefits.join(', ') : (product.benefits || ''),
      usage: product.usage || '',
      narrative: product.narrative || '',
      alice_lab: product.alice_lab || '',
      specification: product.specification || '',
      xiaohongshu_url: product.xiaohongshu_url || '',
      similar_ids: Array.isArray(product.similar_ids) ? product.similar_ids.join(', ') : (product.similar_ids || ''),
      gallery_urls: Array.isArray(product.gallery_urls) ? product.gallery_urls.join('\n') : (product.gallery_urls || ''),
      sort_order: String(product.sort_order ?? 0),
      admin_note: product.admin_note || '',
      is_active: product.is_active ?? true,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const backToList = () => {
    setViewMode('list');
    setEditingId(null);
    setForm(emptyForm());
    setShowDetailId(null);
    // 清除全局预览链接
    setPreviewUrl(null);
  };

  // ---- 计算累计值（从流水账自动算）----
  const calcTotals = useCallback((f: ProductForm) => {
    const totalInbound = f.inboundRecords.reduce((s, r) => s + (r.totalMl || 0), 0);
    const totalSales = f.salesRecords.reduce((s, r) => s + (r.totalMl || 0), 0);
    const totalCostFromInbound = f.inboundRecords.reduce((s, r) => s + (r.totalCost || 0), 0);
    const otherCostTotal = f.otherCosts.reduce((s, r) => s + (r.amount || 0), 0);
    const totalCost = totalCostFromInbound + otherCostTotal;
    const totalRevenue = f.salesRecords.reduce((s, r) => s + (r.totalRevenue || 0), 0);
    return {
      totalInbound,
      totalSales,
      remaining: totalInbound - totalSales,
      totalCost,
      totalRevenue,
      profit: totalRevenue - totalCost,
    };
  }, []);

  const handleSave = async () => {
    if (!form.name_cn.trim()) { warning('请填写产品名称！'); return; }
    if (!form.display_name.trim()) { warning('请填写前台展示名称！'); return; }
    if (!form.category) { warning('请选择子分类！'); return; }

    try {
      setSaving(true);

      let finalCode = form.code.trim();
      if (!finalCode && form.category) {
        const catInfo = CATEGORY_SERIES_MAP[form.category];
        if (catInfo) {
          const prefix = catInfo.seriesCode;
          const seq = String(products.length + 1).padStart(3, '0');
          finalCode = `${prefix}-${seq}`;
        }
      }

      const catInfo = CATEGORY_SERIES_MAP[form.category];
      // 宽松匹配：兼容 'yuan'/'yuans' 等格式差异
      const targetSeries = catInfo
        ? series.find(s => s.code === catInfo.seriesCode || s.code.startsWith(catInfo.seriesCode))
        : null;

      // 自动计算累计值
      const totals = calcTotals(form);

      // series_id：编辑时保留原始值，新建时从 category 推断
      const resolvedSeriesId = editingId
        ? (targetSeries?.id || products.find(p => p.id === editingId)?.series_id || null)
        : (targetSeries?.id || null);

      const record: Partial<Product> = {
        code: finalCode || null,
        name_cn: form.name_cn.trim(),
        display_name: form.display_name.trim() || null,
        name_en: form.name_en.trim() || null,
        series_id: resolvedSeriesId,
        // country_id 不再使用，产地信息统一写入 origin 文字字段
        category: form.category as any,
        group_name: catInfo ? `${catInfo.seriesName}·${catInfo.label}` : null,

        short_desc: form.short_desc.trim() || null,
        element: form.element || null,
        origin: form.origin.trim() || null,
        extraction_method: form.extraction_method.trim() || null,
        description: form.description.trim() || null,
        scientific_name: form.scientific_name.trim() || null,

        // 各规格定价
        price_5ml: parseFloat(form.price_5ml) || null,
        price_10ml: parseFloat(form.price_10ml) || null,
        price_15ml: parseFloat(form.price_15ml) || null,
        price_30ml: parseFloat(form.price_30ml) || null,
        price_50ml: parseFloat(form.price_50ml) || null,
        price_100ml: parseFloat(form.price_100ml) || null,

        // 供应商（取最新一条入库记录的供应商）
        supplier_code: form.inboundRecords.length > 0
          ? form.inboundRecords[form.inboundRecords.length - 1].supplier || null
          : null,

        // 进销存累计（自动计算）
        total_inbound_ml: totals.totalInbound,
        total_sales_ml: totals.totalSales,
        remaining_ml: totals.remaining,
        total_cost: totals.totalCost,
        total_revenue: totals.totalRevenue,
        total_profit: totals.profit,

        image_url: form.image_url.trim() || null,
        benefits: form.benefits.split(/[,，]/).map(s => s.trim()).filter(Boolean),
        usage: form.usage.trim() || null,
        narrative: form.narrative.trim() || null,
        alice_lab: form.alice_lab.trim() || null,
        specification: form.specification.trim() || null,
        xiaohongshu_url: form.xiaohongshu_url.trim() || null,
        similar_ids: form.similar_ids.split(/[,，]/).map(s => s.trim()).filter(Boolean),
        gallery_urls: form.gallery_urls.split('\n').map(s => s.trim()).filter(Boolean),
        is_active: form.is_active,
        sort_order: parseInt(form.sort_order) || 0,
      };

      let savedId = editingId;
      if (editingId) {
        await productService.update(editingId, record);
      } else {
        const created = await productService.create(record);
        savedId = created.id;
      }
      // 内部备注单独保存：备注 migration 未执行时不拖垮主保存，明确提示
      if (savedId && form.admin_note.trim()) {
        try {
          await productService.update(savedId, { admin_note: form.admin_note.trim() });
        } catch (noteErr: any) {
          warning(/admin_note/i.test(String(noteErr?.message || ''))
            ? '商品已保存，但备注列尚未开通（需执行备注 migration），备注未保存'
            : '商品已保存，但备注保存失败，请在列表行内重试');
        }
      }

        await loadData();
        // 编辑时停留在当前页面，新增时返回列表
        if (!editingId) {
          backToList();
        } else {
          setViewMode('edit');
        }
    } catch (err: any) {
      console.error('保存失败:', err);
      error('保存失败：' + (err.message || '未知错误'));
    } finally {
      setSaving(false);
    }
  };

  // 错误说人话：不把英文 err.message 直出给运营（原文进 console）
  const humanError = (err: any, action: string): string => {
    console.error(action + '失败:', err);
    const msg = String(err?.message || '');
    if (/permission|row-level security|rls|not authorized|jwt/i.test(msg)) return `${action}失败：当前账号没有写权限，请确认以管理员 Auth 登录后重试`;
    if (/admin_note/i.test(msg)) return `${action}失败：备注列尚未开通，需先执行备注 migration 后再试`;
    if (/duplicate|unique/i.test(msg)) return `${action}失败：编码与已有商品重复，换一个编码再试`;
    if (/fetch|network|timeout/i.test(msg)) return `${action}失败：网络不通，改动未保存，请检查网络后重试`;
    return `${action}失败：改动未保存，请重试；仍失败请把商品编码发给技术排查`;
  };

  // 行内编辑/队列共用：乐观更新 → service 保存 → 审计 → 撤销 toast；失败回滚并抛错保留输入
  const patchProduct = async (product: Product, patch: Partial<Product>, label: string) => {
    const before: Partial<Product> = {};
    (Object.keys(patch) as (keyof Product)[]).forEach(k => { (before as any)[k] = (product as any)[k] ?? null; });
    setProducts(prev => prev.map(p => p.id === product.id ? { ...p, ...patch } : p));
    try {
      await productService.update(product.id, patch);
    } catch (err: any) {
      setProducts(prev => prev.map(p => p.id === product.id ? { ...p, ...before } : p));
      error(humanError(err, label));
      throw err;
    }
    if (user) await writeAuditLog(user.id, 'inline_update', 'product', product.id, {
      product_name: product.name_cn, product_code: product.code, label, from: before, to: patch,
    });
    undoable(`已${label}「${product.name_cn}」`, async () => {
      setProducts(prev => prev.map(p => p.id === product.id ? { ...p, ...before } : p));
      try {
        await productService.update(product.id, before);
        if (user) await writeAuditLog(user.id, 'inline_update', 'product', product.id, { undo: true, label });
      } catch (err: any) {
        setProducts(prev => prev.map(p => p.id === product.id ? { ...p, ...patch } : p));
        error(humanError(err, '撤销'));
      }
    });
  };

  const handleDelete = async (id: string) => {
    if (!(await confirmDialog({ title: '删除此产品？', description: '此操作不可恢复，产品数据将永久删除。', confirmLabel: '删除', tone: 'danger' }))) return;
    try {
      await productService.delete(id);
      await loadData();
    } catch (err: any) { error('删除失败：' + err.message); }
  };

  const handleToggleActive = async (product: Product) => {
    try {
      await patchProduct(product, { is_active: !product.is_active }, product.is_active ? '下架' : '上架');
    } catch { /* patchProduct 已回滚+提示 */ }
  };

  // ---- 批量上下架（二次确认 + 审计 + 10 秒撤销）----
  const handleBulkStatus = async (isActive: boolean) => {
    const targets = selectedProducts.filter(p => p.is_active !== isActive);
    if (targets.length === 0) { warning(`已选商品均已${isActive ? '上架' : '下架'}，无需操作`); return; }
    // 确认分级：≤20 款直接执行+撤销 toast；>20 款才二次确认
    if (targets.length > 20 && !(await confirmDialog({ title: `${isActive ? '上架' : '下架'} ${targets.length} 款商品？`, description: isActive ? '上架后前台立即可见。' : '下架后前台立即不可见，执行后 10 秒内可撤销。', confirmLabel: isActive ? '上架' : '下架' }))) return;
    const ids = targets.map(p => p.id);
    try {
      setBatchBusy(true);
      const updated = await productService.bulkUpdateStatus(ids, isActive);
      if (user) await writeAuditLog(user.id, isActive ? 'bulk_activate' : 'bulk_deactivate', 'product', null, {
        ids, codes: targets.map(p => p.code), count: updated,
        from: isActive ? '下架' : '上架', to: isActive ? '上架' : '下架',
      });
      success(`已${isActive ? '上架' : '下架'} ${updated} 款${updated < ids.length ? `（${ids.length - updated} 款未更新，请核对）` : ''}`);
      showUndo(`已${isActive ? '上架' : '下架'} ${updated} 款商品`, async () => {
        await productService.bulkUpdateStatus(ids, !isActive);
        if (user) await writeAuditLog(user.id, isActive ? 'bulk_deactivate' : 'bulk_activate', 'product', null, { ids, undo: true });
        await loadData();
      });
      setSelectedIds(new Set());
      await loadData();
    } catch (err: any) { error('批量操作失败：' + (err.message || '未知错误')); }
    finally { setBatchBusy(false); }
  };

  // ---- 批量改价预览与执行 ----
  const pricePreview = useMemo(() => {
    const v = parseFloat(priceValue);
    if (!priceModalOpen || Number.isNaN(v)) return [] as { product: Product; field: PriceField; oldPrice: number; newPrice: number; key: string }[];
    const fields = priceField === 'all' ? PRICE_FIELDS : [priceField];
    const rows: { product: Product; field: PriceField; oldPrice: number; newPrice: number; key: string }[] = [];
    for (const product of selectedProducts) {
      for (const field of fields) {
        const oldPrice = Number(product[field]) || 0;
        if (oldPrice <= 0) continue;
        const raw = priceMode === 'percent' ? oldPrice * (1 + v / 100) : oldPrice + v;
        rows.push({ product, field, oldPrice, newPrice: Math.round(raw * 100) / 100, key: `${product.id}:${field}` });
      }
    }
    return rows;
  }, [priceModalOpen, priceValue, priceMode, priceField, selectedProducts]);

  const handleBulkPrice = async () => {
    const rows = pricePreview.filter(r => r.newPrice > 0 && !priceExcluded.has(r.key));
    if (rows.length === 0) { warning('没有可执行的改价行（新价须大于 0）'); return; }
    if (!(await confirmDialog({ title: `修改 ${rows.length} 个规格价格？`, description: '新价立即对前台生效，执行后可撤销回写旧价。', confirmLabel: '确认改价' }))) return;
    const byProduct = new Map<string, { product: Product; patch: Partial<Product>; olds: Partial<Product> }>();
    for (const r of rows) {
      const cur = byProduct.get(r.product.id) || { product: r.product, patch: {}, olds: {} };
      (cur.patch as any)[r.field] = r.newPrice;
      (cur.olds as any)[r.field] = r.oldPrice;
      byProduct.set(r.product.id, cur);
    }
    let ok = 0; const failed: string[] = [];
    try {
      setBatchBusy(true);
      for (const { product, patch } of byProduct.values()) {
        try { await productService.update(product.id, patch); ok++; }
        catch { failed.push(product.code || product.name_cn); }
      }
      if (user) await writeAuditLog(user.id, 'bulk_price', 'product', null, {
        mode: priceMode, value: parseFloat(priceValue), field: priceField,
        items: rows.map(r => ({ code: r.product.code, field: r.field, from: r.oldPrice, to: r.newPrice })),
        failed,
      });
      success(`改价完成：成功 ${ok} 款${failed.length ? `，失败 ${failed.length} 款（${failed.join('、')}）` : ''}`);
      const snapshot = [...byProduct.values()];
      showUndo(`已修改 ${ok} 款商品价格`, async () => {
        for (const { product, olds } of snapshot) await productService.update(product.id, olds);
        if (user) await writeAuditLog(user.id, 'bulk_price', 'product', null, { undo: true, count: snapshot.length });
        await loadData();
      });
      setPriceModalOpen(false); setPriceValue(''); setPriceExcluded(new Set());
      setSelectedIds(new Set());
      await loadData();
    } finally { setBatchBusy(false); }
  };

  // ---- 商品克隆（草稿、库存不复制）----
  const handleClone = async (product: Product) => {
    if (!(await confirmDialog({ title: `克隆「${product.name_cn}」？`, description: '生成草稿副本，库存/进销存累计不复制，调整后需手动上架。', confirmLabel: '克隆' }))) return;
    try {
      setBatchBusy(true);
      const existing = new Set(products.map(p => p.code).filter(Boolean));
      let newCode = product.code ? `${product.code}-COPY` : '';
      if (newCode) { let i = 2; while (existing.has(newCode)) newCode = `${product.code}-COPY${i++}`; }
      const full = (await productService.getById(product.id).catch(() => null)) || product;
      const { id: _id, created_at: _ca, series: _s, country: _c, countries: _cs, similar_products: _sp, series_code: _sc, ...rest } = full as any;
      const created = await productService.create({
        ...rest,
        code: newCode || null,
        name_cn: `${product.name_cn}（副本）`,
        display_name: product.display_name ? `${product.display_name}（副本）` : null,
        is_active: false,
        total_inbound_ml: 0, total_sales_ml: 0, remaining_ml: 0,
        total_cost: 0, total_revenue: 0, total_profit: 0,
        similar_ids: [],
      });
      if (user) await writeAuditLog(user.id, 'clone_product', 'product', created.id, {
        from_code: product.code, to_code: newCode || null, product_name: product.name_cn,
      });
      success('已克隆为草稿，调整后手动上架');
      await loadData();
      startEdit({ ...product, ...created, series: product.series, series_code: product.series_code } as Product);
    } catch (err: any) { error('克隆失败：' + (err.message || '未知错误')); }
    finally { setBatchBusy(false); }
  };

  // ---- 待关注队列模式 ----
  const startQueue = () => {
    const ids = products.filter(needsAttention).map(p => p.id);
    if (ids.length === 0) { info('没有待关注商品，今日无待办'); return; }
    setQueueIds(ids);
    setQueueIndex(0);
  };
  const queueProduct = queueIds ? products.find(p => p.id === queueIds[queueIndex]) : undefined;
  const advanceQueue = () => {
    if (!queueIds) return;
    if (queueIndex + 1 >= queueIds.length) {
      setQueueIds(null);
      success('待关注队列处理完毕');
    } else {
      setQueueIndex(queueIndex + 1);
    }
  };
  const queueActivateAndNext = async () => {
    if (!queueProduct) { advanceQueue(); return; }
    if (!queueProduct.is_active && canToggle) {
      try {
        setQueueBusy(true);
        await patchProduct(queueProduct, { is_active: true }, '上架');
      } catch { return; }
      finally { setQueueBusy(false); }
    }
    advanceQueue();
  };

  // ---- CSV 导入（解析 + 预览纠错，默认草稿）----
  const parseCsv = (text: string): string[][] => {
    const rows: string[][] = []; let row: string[] = []; let cell = ''; let inQuotes = false;
    const src = text.replace(/^\uFEFF/, '');
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (inQuotes) {
        if (ch === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else inQuotes = false; }
        else cell += ch;
      } else if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && src[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        if (row.some(c => c.trim() !== '')) rows.push(row);
        row = [];
      } else cell += ch;
    }
    row.push(cell);
    if (row.some(c => c.trim() !== '')) rows.push(row);
    return rows;
  };

  const handleImportFile = async (file: File) => {
    if (!/\.csv$/i.test(file.name)) { warning('本批只支持 CSV 导入（JSON 后续批次）'); return; }
    const rows = parseCsv(await file.text());
    if (rows.length < 2) { warning('CSV 无数据行'); return; }
    const headerMap: Record<string, string> = {
      '编码': 'code', code: 'code', '中文名': 'name_cn', name_cn: 'name_cn',
      '英文名': 'name_en', name_en: 'name_en', '科学名': 'scientific_name', scientific_name: 'scientific_name',
      '产地': 'origin', origin: 'origin', '规格': 'specification', specification: 'specification',
      '图片': 'image_url', image_url: 'image_url', category: 'category', '分组': 'category',
      price_5ml: 'price_5ml', price_10ml: 'price_10ml', price_15ml: 'price_15ml',
      price_30ml: 'price_30ml', price_50ml: 'price_50ml', price_100ml: 'price_100ml', price_piece: 'price_piece',
      '价格': 'price_10ml',
    };
    const headers = rows[0].map(h => headerMap[h.trim()] || '');
    const existingCodes = new Set(products.map(p => p.code).filter(Boolean));
    const seen = new Set<string>();
    const parsed = rows.slice(1).map((cols, idx) => {
      const record: Record<string, any> = { is_active: false };
      const errors: string[] = [];
      headers.forEach((field, i) => {
        if (!field) return;
        const val = (cols[i] || '').trim();
        if (!val) return;
        if (field.startsWith('price_')) {
          const num = Number(val.replace(/[¥$\s]/g, ''));
          if (Number.isNaN(num) || num < 0) errors.push(`${field} 非有效价格`);
          else record[field] = num;
        } else record[field] = val;
      });
      if (!record.name_cn) errors.push('缺中文名');
      if (record.code) {
        if (existingCodes.has(record.code)) errors.push(`编码 ${record.code} 已存在`);
        if (seen.has(record.code)) errors.push(`编码 ${record.code} 文件内重复`);
        seen.add(record.code);
      }
      return { record: record as Partial<Product>, errors, label: record.name_cn || `第 ${idx + 2} 行` };
    });
    setImportRows(parsed);
  };

  const handleImportConfirm = async () => {
    if (!importRows) return;
    const valid = importRows.filter(r => r.errors.length === 0);
    if (valid.length === 0) { warning('没有可导入的行'); return; }
    try {
      setImportBusy(true);
      const created = await productService.bulkCreate(valid.map(r => r.record));
      if (user) await writeAuditLog(user.id, 'bulk_import', 'product', null, {
        count: created.length, skipped: importRows.length - valid.length,
        codes: created.map(p => p.code),
      });
      success(`导入完成：新增 ${created.length} 款（草稿），跳过 ${importRows.length - valid.length} 行`);
      setImportRows(null); setShowBatchImport(false);
      await loadData();
    } catch (err: any) { error('导入失败：' + (err.message || '未知错误')); }
    finally { setImportBusy(false); }
  };

  // ================================================================
  // 渲染：表单视图（新建/编辑）
  // ================================================================

  if (viewMode === 'create' || viewMode === 'edit') {
    return (
      <div className="space-y-4">
        <ProductEditFormV4
          form={form} setForm={setForm}
          series={series} countries={countries}
          saving={saving} onSave={handleSave} onCancel={backToList}
          isNew={viewMode === 'create'}
          existingCodes={products.map(p => p.code)}
          calcTotals={calcTotals}
          editingId={editingId}
          productBoundCountries={productBoundCountries}
        />
      </div>
    );
  }

  // ================================================================
  // 渲染：利润报表视图
  // ================================================================

  if (viewMode === 'report') {
    return (
      <ProfitReportView
        products={products}
        series={series}
        onBack={() => setViewMode('list')}
      />
    );
  }

  // ================================================================
  // 渲染：列表视图（默认）
  // ================================================================

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-800 bg-gradient-to-r from-emerald-600 to-emerald-500 bg-clip-text text-transparent">产品管理</h2>
          <p className="text-base text-slate-500 mt-1">
            4大系列 · 13个子分类 · 共{stats.total}款产品（上架{stats.active} / 下架{stats.inactive}）
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* 利润报表按钮 */}
          <button onClick={() => setViewMode('report')}
            className="flex items-center gap-2 px-3.5 py-2.5 sm:px-5 sm:py-3 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 rounded-xl font-semibold text-base transition-all duration-200 border border-emerald-500/20 hover:shadow-md"
            title="查看利润报表">
            <BarChart3 size={18} /><span className="hidden sm:inline">利润报表</span>
          </button>
          <button onClick={() => setShowBatchImport(!showBatchImport)}
            className="flex items-center gap-2 px-3.5 py-2.5 sm:px-5 sm:py-3 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl font-medium text-base transition-all duration-200 border border-slate-200 hover:shadow-sm"
            title="批量导入">
            <FileSpreadsheet size={18} /><span className="hidden sm:inline">批量导入</span>
          </button>
          {canEdit && (
            <Perm action="edit_products"><button onClick={startCreate}
              className="flex items-center gap-2 px-3.5 py-2.5 sm:px-5 sm:py-3 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl font-semibold text-base transition-all duration-200 shadow-md hover:shadow-lg hover:shadow-emerald-500/25">
              <Plus size={18} /> <span className="whitespace-nowrap">添加新产品</span>
            </button></Perm>
          )}
        </div>
      </div>

      {/* 批量导入 */}
      {showBatchImport && (
        <div className="rounded-2xl bg-[#FAFCFA] border border-dashed border-[#C8DDD0] p-8">
          <div className="text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#F2F7F3] flex items-center justify-center">
              <Upload size={28} className="text-[#8AA08A]" /></div>
            <div><h3 className="text-[#1A2E1A] font-medium">批量导入产品</h3>
              <p className="text-sm text-[#7A967A] mt-1">支持 CSV（表头：编码/中文名/英文名/price_5ml…price_100ml）；导入默认为草稿，确认无误后手动上架</p></div>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#E8F3EC] hover:bg-[#D4EDDA] text-[#4A7C59] rounded-xl cursor-pointer text-sm font-medium">
                <Upload size={15} /> 选择文件导入
                <input type="file" accept=".csv" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleImportFile(f); e.target.value = ''; }} />
              </label>
              <button onClick={exportCsv}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1C2E20] hover:bg-[#2C3E28] text-[#E8DAC8] rounded-xl text-sm font-medium">
                <FileSpreadsheet size={15} /> 导出 CSV（{products.length} 条）
              </button>
            </div>
            {importRows && (
              <div className="text-left mt-4 bg-white rounded-xl border border-[#E0ECE0] p-4">
                <p className="text-sm font-medium text-[#1A2E1A]">导入预览：共 {importRows.length} 行，可导入 {importRows.filter(r => r.errors.length === 0).length} 行，错误 {importRows.filter(r => r.errors.length > 0).length} 行（错误行跳过）</p>
                <div className="max-h-56 overflow-y-auto mt-2 divide-y divide-[#F0F4F0]">
                  {importRows.map((r, i) => (
                    <div key={i} className="py-1.5 text-xs flex items-center gap-2">
                      <span className={r.errors.length ? 'text-red-500' : 'text-emerald-600'}>{r.errors.length ? '✗' : '✓'}</span>
                      <span className="font-medium text-[#1A2E1A]">{r.label}</span>
                      {r.record.code && <code className="bg-[#F2F7F3] px-1 rounded">{r.record.code}</code>}
                      {r.errors.length > 0 && <span className="text-red-500">{r.errors.join('；')}</span>}
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 mt-3">
                  <button disabled={importBusy} onClick={handleImportConfirm} className="px-4 py-2 rounded-xl text-white text-sm font-medium disabled:opacity-50" style={{ backgroundColor: adminTokens.ink }}>
                    {importBusy ? '导入中…' : `确认导入 ${importRows.filter(r => r.errors.length === 0).length} 款（草稿）`}
                  </button>
                  <button onClick={() => setImportRows(null)} className="px-4 py-2 rounded-xl bg-[#F2F7F3] text-sm text-[#5C725C]">取消</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 撤销横幅（批量操作后 10 秒内可撤销） */}
      {undoBanner && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl text-sm" style={{ backgroundColor: adminTokens.cream, border: `1px solid ${adminTokens.border}`, color: adminTokens.text }}>
          <span className="flex-1">{undoBanner.text}，可在审计日志追溯。</span>
          <button className="font-semibold" style={{ color: adminTokens.amber }} onClick={async () => { const u = undoBanner.undo; setUndoBanner(null); try { await u(); success('已撤销'); } catch (e: any) { error('撤销失败：' + (e.message || '未知错误')); } }}>撤销</button>
          <button onClick={() => setUndoBanner(null)} className="text-[#9AAA9A]"><X size={14} /></button>
        </div>
      )}

      {/* ====== 搜索 & 筛选栏 ====== */}
      <div className="bg-[#FAFCFA] rounded-2xl border border-[#E0ECE0] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9AAA9A]" />
            <input type="text" placeholder="搜索名称、代码、国家..."
              value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded-xl text-sm text-[#1A2E1A] placeholder:text-[#9AAA9A] focus:border-[#4A7C59]/50 focus:outline-none transition-colors" />
          </div>
          <select value={filterSeriesCode} onChange={e => {
            setFilterSeriesCode(e.target.value);
            setFilterCategory('');
            if (e.target.value) {
              setExpandedSeries(prev => { const n = new Set(prev); n.add(e.target.value); return n; });
            }
          }}
            className="px-3 py-2.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded-xl text-sm text-[#1A2E1A] focus:outline-none min-w-[130px]">
            <option value="">全部系列</option>
            {series.map(s => (<option key={s.code} value={s.code}>{s.name_cn}</option>))}
          </select>
          <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)}
            className="px-3 py-2.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded-xl text-sm text-[#1A2E1A] focus:outline-none min-w-[150px]">
            <option value="">全部子分类</option>
            <optgroup label="元·单方"><option value="fire">Fire · 火（花）</option><option value="metal">Metal · 金（果实/种子）</option><option value="wood">Wood · 木（木质/树皮）</option><option value="water">Water · 水（叶/草）</option><option value="earth">Earth · 土（根/树脂）</option><option value="base">Base · 基础油</option></optgroup>
            <optgroup label="合·复方"><option value="body">身体</option><option value="mind">心智</option><option value="soul">灵魂</option></optgroup>
            <optgroup label="生·纯露"><option value="clear">清净</option><option value="nourish">润养</option><option value="soothe">舒缓</option></optgroup>
            <optgroup label="香·空间"><option value="aesthetic">芳香美学</option><option value="meditation">凝思之物</option></optgroup>
          </select>
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value as any)}
            className="px-3 py-2.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded-xl text-sm text-[#1A2E1A] focus:outline-none min-w-[120px]">
            <option value="all">全部状态</option>
            <option value="active">已上架 ({stats.active})</option>
            <option value="inactive">已下架 ({stats.inactive})</option>
          </select>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs text-[#8AA08A]">找到 <strong className="text-[#3D5C3D]">{stats.filtered}</strong> / {stats.total} 款产品</span>
          {(searchQuery || filterSeriesCode || filterCategory || filterStatus !== 'all' || attentionOnly || stockNoticeOnly) && (
            <button onClick={() => { setSearchQuery(''); setFilterSeriesCode(''); setFilterCategory(''); setFilterStatus('all'); setAttentionOnly(false); setStockNoticeOnly(false); }}
              className="text-xs text-[#4A7C59]/80 hover:text-[#4A7C59] flex items-center gap-1"><X size={12} /> 清除筛选</button>
          )}
          <button onClick={() => { setAttentionOnly(!attentionOnly); setStockNoticeOnly(false); if (!attentionOnly) setExpandedSeries(new Set(['yuan', 'he', 'sheng', 'jing'])); }}
            className="text-xs px-2.5 py-1 rounded-lg font-medium border transition-all"
            style={attentionOnly
              ? { backgroundColor: adminTokens.amber, color: '#fff', borderColor: adminTokens.amber }
              : { backgroundColor: adminTokens.cream, color: adminTokens.warning, borderColor: adminTokens.border }}>
            待关注 · 阻断级 ({attentionCount})
          </button>
          {attentionCount > 0 && (
            <button onClick={startQueue}
              className="text-xs px-2.5 py-1 rounded-lg font-medium text-white transition-all"
              style={{ backgroundColor: adminTokens.ink }}>
              逐款处理 →
            </button>
          )}
          <button onClick={() => { setStockNoticeOnly(!stockNoticeOnly); setAttentionOnly(false); if (!stockNoticeOnly) setExpandedSeries(new Set(['yuan', 'he', 'sheng', 'jing'])); }}
            title="库存口径待确认：stock_quantity 与 remaining_ml 均为 0 的在售商品，仅提示不进待办"
            className="text-xs px-2.5 py-1 rounded-lg font-medium border transition-all"
            style={stockNoticeOnly
              ? { backgroundColor: adminTokens.muted, color: '#fff', borderColor: adminTokens.muted }
              : { backgroundColor: '#fff', color: adminTokens.muted, borderColor: adminTokens.border }}>
            库存提示 ({stockNoticeCount})
          </button>
          <button onClick={() => setSelectedIds(new Set(filtered.map(p => p.id)))}
            className="text-xs px-2.5 py-1 rounded-lg bg-[#F2F7F3] text-[#5C725C] border border-transparent hover:border-[#D5E2D5]">
            全选当前筛选结果 ({filtered.length})
          </button>
          {selectedIds.size > 0 && (
            <button onClick={() => setSelectedIds(new Set())} className="text-xs text-[#9AAA9A] hover:text-[#5C725C]">清空选择 ({selectedIds.size})</button>
          )}
          <div className="flex items-center gap-1.5 ml-auto">
            {['yuan','he','sheng','jing'].map(sc => {
              const s = series.find(x => x.code === sc || x.code?.startsWith(sc));
              if (!s) return null;
              const cnt = products.filter(p =>
                p.series?.code === sc || p.series?.code?.startsWith(sc) || p.series_code === sc
              ).length;
              return (
                <button key={sc} onClick={() => handleSeriesFilter(sc)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${filterSeriesCode === sc ? 'bg-[#7BA689]/18 text-[#7BA689] border border-[#7BA689]/25' : 'bg-[#F2F7F3] text-[#6B856B] border border-transparent hover:border-[#D5E2D5]'}`}
                  title={filterSeriesCode === sc ? '点击取消筛选' : `点击筛选并展开 ${s.name_cn} 系列`}>
                  {s.name_cn} ({cnt})
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ====== 产品列表（折叠分组） ====== */}
      {loading ? (
        <div className="space-y-2" aria-label="商品加载中">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="flex items-center gap-4 px-4 py-3 rounded-xl border bg-white animate-pulse" style={{ borderColor: adminTokens.border }}>
              <div className="w-12 h-12 rounded-lg" style={{ backgroundColor: adminTokens.cream }} />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-1/3 rounded" style={{ backgroundColor: adminTokens.cream }} />
                <div className="h-3 w-1/2 rounded" style={{ backgroundColor: adminTokens.cream }} />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-[#8AA08A]">
          <Package size={48} className="mx-auto mb-4 opacity-30" />
          <p className="text-lg">{attentionOnly ? '待关注已清空，阻断问题处理完毕' : stockNoticeOnly ? '没有库存提示商品' : searchQuery || filterSeriesCode || filterCategory ? '没有匹配的产品，试试放宽筛选' : '暂无产品数据'}</p>
          {(searchQuery || filterSeriesCode || filterCategory || filterStatus !== 'all' || attentionOnly || stockNoticeOnly) && (
            <button onClick={() => { setSearchQuery(''); setFilterSeriesCode(''); setFilterCategory(''); setFilterStatus('all'); setAttentionOnly(false); setStockNoticeOnly(false); }}
              className="mt-4 px-5 py-2.5 text-sm rounded-xl border transition-colors" style={{ borderColor: adminTokens.border, color: adminTokens.ink }}>
              清空全部筛选
            </button>
          )}
          {canEdit && (
            <button onClick={startCreate} className="mt-4 px-5 py-2.5 bg-[#4A7C59] hover:bg-[#4A7C59]/80 text-[#1A2E1A] text-sm rounded-xl transition-colors inline-flex items-center gap-2">
              <Plus size={14} /> 添加第一个产品
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {/* 全部展开/折叠 */}
          <div className="flex items-center justify-between px-1">
            <span className="text-xs text-[#9AAA9A]">点击系列名称展开/折叠</span>
            <button onClick={toggleAllSeries}
              className="text-xs text-[#4A7C59]/70 hover:text-[#4A7C59] flex items-center gap-1 transition-colors">
              {expandedSeries.size === 4 ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              {expandedSeries.size === 4 ? '全部折叠' : '全部展开'}
            </button>
          </div>

          {groupedProducts.map(group => {
            const isExpanded = expandedSeries.has(group.code);
            return (
              <div key={group.code} className="rounded-2xl border border-[#E0ECE0] bg-white overflow-hidden">
                {/* 系列标题栏（可点击折叠） */}
                <button
                  onClick={() => toggleSeriesExpand(group.code)}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-[#FAFCFA] transition-colors"
                >
                  <span
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: group.color }}
                  />
                  <span className="text-sm md:text-sm text-[13px] font-semibold text-[#1A2E1A]">{group.name}</span>
                  <span className="text-xs text-[#8AA08A] hidden md:inline">{group.label}</span>
                  <span className="ml-auto text-xs text-[#9AAA9A] font-mono">{group.products.length}款</span>
                  <span className={`transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}>
                    <ChevronDown size={14} className="text-[#9AAA9A]" />
                  </span>
                </button>

                {/* 展开的产品列表 */}
                {isExpanded && (
                  <div className="border-t border-[#E0ECE0]">
                    {group.products.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-[#A8BAA8]">该系列暂无产品</div>
                    ) : (
                      <>
                        {/* 桌面端：列表行 */}
                        <div className="hidden md:block divide-y divide-[#F0F4F0]">
                          {(showAllGroups.has(group.code) ? group.products : group.products.slice(0, 40)).map(product => (
                            <ProductCard
                              key={product.id} product={product}
                              productBoundCountries={productBoundCountries}
                              onEdit={() => startEdit(product)}
                              onDelete={() => handleDelete(product.id)}
                              onToggleActive={() => handleToggleActive(product)}
                              showDetail={showDetailId === product.id}
                              onToggleDetail={() => setShowDetailId(showDetailId === product.id ? null : product.id)}
                              canToggle={canToggle}
                              canEdit={canEdit}
                              selected={selectedIds.has(product.id)}
                              onToggleSelect={() => toggleSelect(product.id)}
                              onClone={() => handleClone(product)}
                              onPatch={patchProduct}
                            />
                          ))}
                        </div>
                        {/* 移动端：卡片视图 */}
                        <div className="md:hidden space-y-2 p-3">
                          {(showAllGroups.has(group.code) ? group.products : group.products.slice(0, 40)).map(product => {
                            const unit = product.category === 'aesthetic' || product.category === 'meditation' ? '件' : 'ml';
                            return (
                              <div key={product.id}
                                className="bg-white rounded-xl border border-[#E0ECE0] overflow-hidden active:scale-[0.98] transition-transform"
                              >
                                <div className="flex items-center gap-3 p-3" onClick={() => startEdit(product)}>
                                  <input type="checkbox" checked={selectedIds.has(product.id)}
                                    onClick={e => e.stopPropagation()} onChange={() => toggleSelect(product.id)}
                                    className="w-4 h-4 flex-shrink-0 accent-[#1e3a32]" aria-label={`选择 ${product.name_cn}`} />
                                  {/* 缩略图 */}
                                  <div className="w-14 h-14 rounded-lg overflow-hidden bg-[#F2F7F3] flex-shrink-0">
                                    {product.image_url ? (
                                      <img src={product.image_url.includes('placeholder-generic') && product.code ? `/product-images/${product.code}.svg` : product.image_url} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center text-[#A8BAA8]"><Package size={20} /></div>
                                    )}
                                  </div>
                                  {/* 信息（UX-3 瘦身+行内编辑） */}
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-[11px] px-1.5 py-0.5 rounded-full font-medium flex-shrink-0"
                                        style={product.is_active
                                          ? { backgroundColor: '#e8f3ec', color: adminTokens.success }
                                          : { backgroundColor: adminTokens.cream, color: adminTokens.muted, border: `1px solid ${adminTokens.border}` }}>
                                        {product.is_active ? '在售' : '已下架'}
                                      </span>
                                      <span className="text-sm font-medium truncate" style={{ color: adminTokens.text }}>{product.display_name || product.name_cn}</span>
                                    </div>
                                    <div className="flex items-center gap-x-2 gap-y-1 mt-1 text-xs flex-wrap" style={{ color: adminTokens.muted }}>
                                      {product.code && <code className="px-1 rounded font-mono" style={{ backgroundColor: adminTokens.cream }}>{product.code}</code>}
                                      <InlineNumber
                                        value={Number(product[primaryPriceField(product)]) > 0 ? Number(product[primaryPriceField(product)]) : null}
                                        prefix="¥"
                                        suffix={`/${PRICE_FIELD_LABELS[primaryPriceField(product)]}`}
                                        disabled={!canEdit}
                                        ariaLabel={`${product.name_cn} ${PRICE_FIELD_LABELS[primaryPriceField(product)]} 价格`}
                                        emptyLabel="缺价 · 点此填"
                                        onSave={next => patchProduct(product, { [primaryPriceField(product)]: next } as Partial<Product>, `改价 ${PRICE_FIELD_LABELS[primaryPriceField(product)]} ¥${product[primaryPriceField(product)] ?? '—'} → ¥${next}`)}
                                      />
                                      <InlineNumber
                                        value={Number(product.stock_quantity ?? 0)}
                                        suffix="件"
                                        allowZero
                                        integer
                                        zeroDanger
                                        disabled={!canEdit}
                                        ariaLabel={`${product.name_cn} 现货库存件数`}
                                        onSave={next => patchProduct(product, { stock_quantity: next }, `库存 ${product.stock_quantity ?? 0} → ${next} 件`)}
                                      />
                                      {productIssues(product).slice(0, 2).map(issue => (
                                        <span key={issue} className="text-[11px] px-1 py-0.5 rounded" style={blockingIssues(product).includes(issue) ? { backgroundColor: adminTokens.cream, color: adminTokens.warning, border: `1px solid ${adminTokens.border}` } : { backgroundColor: '#fff', color: adminTokens.muted, border: `1px dashed ${adminTokens.border}` }}>{issue}</span>
                                      ))}
                                      {productIssues(product).length > 2 && <span className="text-[11px]">+{productIssues(product).length - 2}</span>}
                                    </div>
                                    <div className="mt-0.5 text-xs max-w-full" onClick={e => e.stopPropagation()}>
                                      <span style={{ color: adminTokens.muted }}>备注 </span>
                                      <InlineText value={product.admin_note} disabled={!canEdit} mutedEmpty maxLength={500}
                                        ariaLabel={`${product.name_cn} 内部备注`} emptyLabel="+备注" placeholder="内部备注（仅后台可见）"
                                        onSave={next => patchProduct(product, { admin_note: next || null }, '改备注')} />
                                    </div>
                                  </div>
                                  {/* 操作 */}
                                  <div className="flex flex-col gap-1 flex-shrink-0" onClick={e => e.stopPropagation()}>
                                    <button onClick={(e) => { e.stopPropagation(); handleToggleActive(product); }}
                                      aria-label={product.is_active ? `下架 ${product.name_cn}` : `上架 ${product.name_cn}`}
                                      className="p-2 hover:bg-[#EEF4EF] rounded-lg transition-colors">
                                      {product.is_active ? <ToggleRight size={18} className="text-green-400" /> : <ToggleLeft size={18} className="text-[#9AAA9A]" />}
                                    </button>
                                    <button onClick={(e) => { e.stopPropagation(); startEdit(product); }}
                                      aria-label={`编辑 ${product.name_cn}`}
                                      className="p-2 hover:bg-[#EEF4EF] rounded-lg transition-colors">
                                      <Edit2 size={13} className="text-[#5C725C]" />
                                    </button>
                                    {canEdit && (
                                      <button onClick={(e) => { e.stopPropagation(); handleClone(product); }} title="克隆为草稿"
                                        className="p-1.5 hover:bg-[#EEF4EF] rounded-lg transition-colors">
                                        <Copy size={13} className="text-[#5C725C]" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        {!showAllGroups.has(group.code) && group.products.length > 40 && (
                          <button
                            onClick={() => setShowAllGroups(prev => new Set(prev).add(group.code))}
                            className="w-full py-3 text-xs text-[#4A7C59] hover:bg-[#FAFCFA] transition-colors border-t border-[#F0F4F0]"
                          >
                            显示全部 {group.products.length} 款（已显示 40）
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ====== 待关注队列模式 ====== */}
      {queueIds && queueProduct && (
        <AttentionQueue
          key={queueProduct.id}
          product={queueProduct}
          position={queueIndex + 1}
          total={queueIds.length}
          canEdit={canEdit}
          canToggle={canToggle}
          busy={queueBusy}
          onPatch={patchProduct}
          onActivateAndNext={queueActivateAndNext}
          onSkip={advanceQueue}
          onExit={() => setQueueIds(null)}
          onOpenFullEdit={(prod) => { setQueueIds(null); startEdit(prod); }}
        />
      )}

      {/* ====== 浮动批量操作条 ====== */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 px-4 py-3 rounded-2xl shadow-2xl text-white text-sm flex-wrap justify-center max-w-[94vw]"
          style={{ backgroundColor: adminTokens.ink }}>
          <span className="font-semibold">已选 {selectedIds.size} 项</span>
          {canToggle && <button disabled={batchBusy} onClick={() => handleBulkStatus(true)} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-50">批量上架</button>}
          {canToggle && <button disabled={batchBusy} onClick={() => handleBulkStatus(false)} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-50">批量下架</button>}
          {canEdit && <button disabled={batchBusy} onClick={() => setPriceModalOpen(true)} className="px-3 py-1.5 rounded-lg font-medium disabled:opacity-50" style={{ backgroundColor: adminTokens.amber }}>批量改价</button>}
          <button onClick={() => setSelectedIds(new Set())} className="px-2 py-1.5 text-white/70 hover:text-white">取消选择</button>
        </div>
      )}

      {/* ====== 批量改价弹窗 ====== */}
      {priceModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/30 backdrop-blur-sm" onClick={() => setPriceModalOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-[95vw] max-w-lg max-h-[88vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E0ECE0]">
              <h3 className="font-bold text-[#1A2E1A]">批量改价（已选 {selectedIds.size} 款）</h3>
              <button onClick={() => setPriceModalOpen(false)} className="p-1.5 text-[#9AAA9A] hover:text-[#5C725C] rounded-lg"><X size={18} /></button>
            </div>
            <div className="p-5 space-y-3 overflow-y-auto">
              <div className="flex gap-2 flex-wrap">
                <select value={priceMode} onChange={e => setPriceMode(e.target.value as any)} className="px-3 py-2 border border-[#D5E2D5] rounded-xl text-sm">
                  <option value="percent">百分比 ±%</option>
                  <option value="fixed">固定额 ±¥</option>
                </select>
                <input type="number" step="0.01" value={priceValue} onChange={e => setPriceValue(e.target.value)}
                  placeholder={priceMode === 'percent' ? '如 5 或 -10' : '如 10 或 -20'}
                  className="px-3 py-2 border border-[#D5E2D5] rounded-xl text-sm w-32" />
                <select value={priceField} onChange={e => setPriceField(e.target.value as any)} className="px-3 py-2 border border-[#D5E2D5] rounded-xl text-sm">
                  <option value="all">全部规格</option>
                  {PRICE_FIELDS.map(f => <option key={f} value={f}>{PRICE_FIELD_LABELS[f]}</option>)}
                </select>
              </div>
              {priceValue !== '' && (
                <div className="border border-[#E0ECE0] rounded-xl divide-y divide-[#F0F4F0] max-h-64 overflow-y-auto">
                  {pricePreview.length === 0 && <p className="p-3 text-xs text-[#9AAA9A]">已选商品在该规格下无价格</p>}
                  {pricePreview.map(r => {
                    const invalid = r.newPrice <= 0;
                    const excluded = invalid || priceExcluded.has(r.key);
                    return (
                      <label key={r.key} className={`flex items-center gap-2 px-3 py-2 text-xs cursor-pointer ${invalid ? 'bg-red-50' : ''}`}>
                        <input type="checkbox" disabled={invalid} checked={!excluded}
                          onChange={() => setPriceExcluded(prev => { const n = new Set(prev); if (n.has(r.key)) n.delete(r.key); else n.add(r.key); return n; })}
                          className="accent-[#1e3a32]" />
                        <span className="flex-1 truncate">{r.product.name_cn} · {PRICE_FIELD_LABELS[r.field]}</span>
                        <span className="font-mono">¥{r.oldPrice} → <span className={invalid ? 'text-red-500 font-bold' : 'font-bold'}>¥{r.newPrice}</span></span>
                        {invalid && <span className="text-red-500">新价≤0 已排除</span>}
                      </label>
                    );
                  })}
                </div>
              )}
              <div className="flex gap-2">
                <button disabled={batchBusy || priceValue === ''} onClick={handleBulkPrice}
                  className="px-4 py-2.5 rounded-xl text-white text-sm font-medium disabled:opacity-50" style={{ backgroundColor: adminTokens.ink }}>
                  {batchBusy ? '执行中…' : `确认改价 ${pricePreview.filter(r => r.newPrice > 0 && !priceExcluded.has(r.key)).length} 行`}
                </button>
                <button onClick={() => setPriceModalOpen(false)} className="px-4 py-2.5 rounded-xl bg-[#F2F7F3] text-sm text-[#5C725C]">取消</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====== 右下角浮动快捷按钮 ====== */}
      <div className="fixed right-6 bottom-6 z-50 flex flex-col items-end gap-3">
        {/* 搜索浮窗（点击展开/收起） */}
        <div className="relative">
          {floatingSearchOpen && (
            <div className="absolute bottom-12 right-0 mb-2 w-72 bg-white/95 backdrop-blur-xl rounded-2xl border border-[#E0ECE0] shadow-2xl p-3 space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
              <input
                autoFocus
                type="text"
                placeholder="搜索产品名称、代码…"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                onKeyDown={e => { if (e.key === 'Escape') setFloatingSearchOpen(false); }}
                className="w-full px-3 py-2.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded-xl text-sm text-[#1A2E1A] placeholder:text-[#9AAA9A] focus:border-[#4A7C59]/50 focus:outline-none"
              />
              {searchQuery && (
                <div className="text-xs text-[#8AA08A] px-1">找到 {stats.filtered} / {stats.total} 款</div>
              )}
            </div>
          )}
          <button
            onClick={() => { setFloatingSearchOpen(!floatingSearchOpen); setFloatingMenuOpen(false); }}
            className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-white shadow-lg border border-[#E0ECE0] flex items-center justify-center text-[#5C725C] hover:bg-[#F2F7F3] transition-all hover:shadow-xl"
            title="快速搜索"
          >
            <Search size={16} className="md:size-5" />
          </button>
        </div>

        {/* 多功能菜单 */}
        <div className="relative">
          {floatingMenuOpen && (
            <div className="absolute bottom-12 right-0 mb-2 bg-white/95 backdrop-blur-xl rounded-2xl border border-[#E0ECE0] shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200 min-w-[160px]">
              <button
                onClick={() => { setViewMode('report'); setFloatingMenuOpen(false); }}
                className="w-full flex items-center gap-2.5 px-4 py-3 text-sm text-[#3D5C3D] hover:bg-[#F2F7F3] transition-colors"
              >
                <BarChart3 size={16} className="text-emerald-500" />
                利润报表
              </button>
              <button
                onClick={() => { setShowBatchImport(true); setFloatingMenuOpen(false); }}
                className="w-full flex items-center gap-2.5 px-4 py-3 text-sm text-[#3D5C3D] hover:bg-[#F2F7F3] transition-colors border-t border-[#F0F4F0]"
              >
                <FileSpreadsheet size={16} className="text-blue-500" />
                批量导入
              </button>
                <button
                  onClick={() => { toggleAllSeries(); setFloatingMenuOpen(false); }}
                  className="w-full flex items-center gap-2.5 px-4 py-3 text-sm text-[#3D5C3D] hover:bg-[#F2F7F3] transition-colors border-t border-[#F0F4F0]"
                >
                <Package size={16} className="text-amber-500" />
                {expandedSeries.size === 4 ? '全部折叠' : '全部展开并重置筛选'}
              </button>
            </div>
          )}
          <button
            onClick={() => { setFloatingMenuOpen(!floatingMenuOpen); setFloatingSearchOpen(false); }}
            className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-white shadow-lg border border-[#E0ECE0] flex items-center justify-center text-[#5C725C] hover:bg-[#F2F7F3] transition-all hover:shadow-xl"
            title="更多操作"
          >
            <Settings2 size={16} className="md:size-5" />
          </button>
        </div>

        {/* 添加新产品 — 主按钮 */}
        {canEdit && (
          <button
            onClick={startCreate}
            className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-[#4A7C59] hover:bg-[#3D6B4A] shadow-xl hover:shadow-2xl flex items-center justify-center text-white transition-all active:scale-95"
            title="添加新产品"
          >
            <Plus size={20} className="md:size-6" />
          </button>
        )}
      </div>
      {/* 移动端底部留白 */}
      <div className="h-20 md:hidden" />
    </div>
  );
}


// ============================================
// 产品卡片组件（列表行）
// ============================================

// 英文全译覆盖清单按需动态加载（原静态 import 把 97KB gzip 文案块拖进列表页）
let enFullCodesCache: Set<string> | null = null;
let enFullCodesPromise: Promise<Set<string>> | null = null;
function useEnFullCodes(): Set<string> | null {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (enFullCodesCache) return;
    if (!enFullCodesPromise) {
      enFullCodesPromise = import('../../data/productEnFull')
        .then(m => { enFullCodesCache = new Set(Object.keys(m.PRODUCT_EN_FULL)); return enFullCodesCache; })
        .catch(() => { enFullCodesCache = new Set<string>(); return enFullCodesCache; });
    }
    let alive = true;
    enFullCodesPromise.then(() => { if (alive) setTick(n => n + 1); });
    return () => { alive = false; };
  }, []);
  return enFullCodesCache;
}

function ProductCard({ product, productBoundCountries, onEdit, onDelete, onToggleActive, showDetail, onToggleDetail, canToggle, canEdit, selected, onToggleSelect, onClone, onPatch }: {
  product: Product;
  productBoundCountries: Record<string, string[]>;
  onEdit: () => void;
  onDelete: () => void;
  onToggleActive: () => void;
  showDetail: boolean;
  onToggleDetail: () => void;
  canToggle: boolean;
  canEdit: boolean;
  selected: boolean;
  onToggleSelect: () => void;
  onClone: () => void;
  onPatch: (product: Product, patch: Partial<Product>, label: string) => Promise<void>;
}) {
  const enFullCodes = useEnFullCodes();
  // 检查是否是香系列
  const isJing = product.category === 'aesthetic' || product.category === 'meditation';
  const unit = isJing ? '件' : 'ml';

  return (
    <div className={`group rounded-xl bg-white border transition-all duration-200 ${showDetail ? 'border-[#C8DDD0]' : 'border-[#E0ECE0] hover:border-[#D5E2D5]'}`}>
      <div className="flex items-center gap-4 px-4 py-3 cursor-pointer" onClick={onEdit}>
        <input type="checkbox" checked={selected} onClick={e => e.stopPropagation()} onChange={onToggleSelect}
          className="w-4 h-4 flex-shrink-0 accent-[#1e3a32]" aria-label={`选择 ${product.name_cn}`} />
        {/* 缩略图 */}
        <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#F2F7F3] flex-shrink-0">
          {product.image_url ? (
            <img src={product.image_url.includes('placeholder-generic') && product.code ? `/product-images/${product.code}.svg` : product.image_url} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[#A8BAA8]"><Package size={18} /></div>
          )}
        </div>

        {/* 信息（UX-3 瘦身：状态+名+编码+主规格价+库存+问题≤2，其余进展开详情） */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[11px] px-1.5 py-0.5 rounded-full font-medium flex-shrink-0"
              style={product.is_active
                ? { backgroundColor: '#e8f3ec', color: adminTokens.success }
                : { backgroundColor: adminTokens.cream, color: adminTokens.muted, border: `1px solid ${adminTokens.border}` }}>
              {product.is_active ? '在售' : '已下架'}
            </span>
            <h4 className="text-sm font-medium truncate" style={{ color: adminTokens.text }}>{product.display_name || product.name_cn}</h4>
            {product.name_en && <span className="text-xs hidden lg:inline truncate" style={{ color: adminTokens.muted }}>{product.name_en}</span>}
          </div>
          <div className="flex items-center gap-x-3 gap-y-1 mt-1 text-xs flex-wrap" style={{ color: adminTokens.muted }}>
            {product.code
              ? <code className="px-1.5 py-0.5 rounded font-mono" style={{ backgroundColor: adminTokens.cream }}>{product.code}</code>
              : <span style={{ color: adminTokens.danger }}>缺编码</span>}
            <InlineNumber
              value={Number(product[primaryPriceField(product)]) > 0 ? Number(product[primaryPriceField(product)]) : null}
              prefix="¥"
              suffix={`/${PRICE_FIELD_LABELS[primaryPriceField(product)]}`}
              disabled={!canEdit}
              ariaLabel={`${product.name_cn} ${PRICE_FIELD_LABELS[primaryPriceField(product)]} 价格`}
              emptyLabel="缺价 · 点此填"
              onSave={next => onPatch(product, { [primaryPriceField(product)]: next } as Partial<Product>, `改价 ${PRICE_FIELD_LABELS[primaryPriceField(product)]} ¥${product[primaryPriceField(product)] ?? '—'} → ¥${next}`)}
            />
            <span className="inline-flex items-center gap-1">
              <Box size={12} />
              <InlineNumber
                value={Number(product.stock_quantity ?? 0)}
                suffix="件"
                allowZero
                integer
                zeroDanger
                disabled={!canEdit}
                ariaLabel={`${product.name_cn} 现货库存件数`}
                onSave={next => onPatch(product, { stock_quantity: next }, `库存 ${product.stock_quantity ?? 0} → ${next} 件`)}
              />
              {Number(product.remaining_ml ?? 0) > 0 && <span>· {product.remaining_ml}{unit} 流水</span>}
            </span>
            {productIssues(product).slice(0, 2).map(issue => (
              <span key={issue} className="text-[11px] px-1.5 py-0.5 rounded" style={blockingIssues(product).includes(issue) ? { backgroundColor: adminTokens.cream, color: adminTokens.warning, border: `1px solid ${adminTokens.border}` } : { backgroundColor: '#fff', color: adminTokens.muted, border: `1px dashed ${adminTokens.border}` }}>{issue}</span>
            ))}
            {productIssues(product).length > 2 && (
              <span className="text-[11px]" title={productIssues(product).join('、')}>+{productIssues(product).length - 2}</span>
            )}
          </div>
          <div className="mt-0.5 text-xs max-w-full" onClick={e => e.stopPropagation()}>
            <span style={{ color: adminTokens.muted }}>备注 </span>
            <InlineText value={product.admin_note} disabled={!canEdit} mutedEmpty maxLength={500}
              ariaLabel={`${product.name_cn} 内部备注`} emptyLabel="+备注" placeholder="内部备注（仅后台可见）"
              onSave={next => onPatch(product, { admin_note: next || null }, '改备注')} />
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="flex items-center gap-1 flex-shrink-0" onClick={e => e.stopPropagation()}>
          {canToggle && (
            <button onClick={(e) => { e.stopPropagation(); onToggleActive(); }} title={product.is_active ? '下架' : '上架'} aria-label={product.is_active ? `下架 ${product.name_cn}` : `上架 ${product.name_cn}`}
              className="p-1.5 hover:bg-[#EEF4EF] rounded-lg transition-colors">
              {product.is_active ? <ToggleRight size={22} className="text-green-400" /> : <ToggleLeft size={22} className="text-[#9AAA9A]" />}
            </button>
          )}
          {canEdit && (
            <button onClick={(e) => { e.stopPropagation(); onEdit(); }} title="编辑" aria-label={`编辑 ${product.name_cn}`}
              className="p-1.5 hover:bg-[#EEF4EF] rounded-lg transition-colors">
              <Edit2 size={14} className="text-[#5C725C]" />
            </button>
          )}
          {canEdit && (
            <button onClick={(e) => { e.stopPropagation(); onClone(); }} title="克隆为草稿" aria-label={`克隆 ${product.name_cn}`}
              className="p-1.5 hover:bg-[#EEF4EF] rounded-lg transition-colors">
              <Copy size={14} className="text-[#5C725C]" />
            </button>
          )}
          <button onClick={(e) => { e.stopPropagation(); onToggleDetail(); }}
            className="p-1.5 hover:bg-[#EEF4EF] rounded-lg" title={showDetail ? '收起' : '详情'} aria-label={showDetail ? `收起 ${product.name_cn} 详情` : `展开 ${product.name_cn} 详情`}>
            {showDetail ? <ChevronUp size={14} className="text-[#5C725C]" /> : <ChevronDown size={14} className="text-[#5C725C]" />}
          </button>
          <button onClick={(e) => { e.stopPropagation(); onDelete(); }} title="删除" aria-label={`删除 ${product.name_cn}`}
            className="p-1.5 hover:bg-red-500/10 rounded-lg">
            <Trash2 size={14} className="text-red-400/50 hover:text-red-400" />
          </button>
        </div>
      </div>

      {/* 展开详情 — 含进销存摘要 */}
      {showDetail && (
        <div className="px-4 pb-4 pt-1 border-t border-[#E0ECE0] mt-1" onClick={e => e.stopPropagation()}>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 text-xs pt-3">
            {[
              ['系列', product.series?.name_cn],
              ['子分类', product.category ? (SUB_CATEGORY_LABELS[product.category as keyof typeof SUB_CATEGORY_LABELS] || product.category) : null],
              ['英文全译', product.code ? (enFullCodes?.has(product.code) ? '已覆盖' : enFullCodes ? '缺' : '…') : null],
              ['国家绑定', productBoundCountries[product.id]?.join('、')],
              ['学名', product.scientific_name],
              ['产地', product.origin],
              ['供应商', product.supplier_code],
              [`进货总量`, `${product.total_inbound_ml ?? 0}${unit}`],
              [`销售总量`, `${product.total_sales_ml ?? 0}${unit}`],
              ['剩余库存', `${product.remaining_ml ?? 0}${unit}`, Number(product.remaining_ml ?? 0) < (isJing ? 5 : 50) ? 'text-orange-400' : ''],
              ['累计利润', `¥${product.total_profit ?? 0}`, Number(product.total_profit ?? 0) > 0 ? 'text-emerald-400' : ''],
            ].map(([label, val, cls]) => (
              <div key={label}>
                <span className="text-[#9AAA9A] block">{label}</span>
                <span className={`${cls || 'text-[#3D5C3D]'} break-all`}>{val || '-'}</span>
              </div>
            ))}
          </div>
          {product.code && (
            <a href={`/#/collection?product=${product.code}`} target="_blank" rel="noreferrer"
              className="inline-flex items-center gap-1 mt-3 text-xs underline underline-offset-2" style={{ color: adminTokens.info }}>
              <ExternalLink size={12} /> 前台详情预览
            </a>
          )}
          {Array.isArray(product.gallery_urls) && product.gallery_urls.length > 0 && (
            <div className="mt-3 flex gap-2 flex-wrap">
              {product.gallery_urls.slice(0, 6).map((url, i) => <img key={i} src={url} alt="" loading="lazy" decoding="async" className="w-16 h-16 rounded-lg object-cover bg-[#F2F7F3]" />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}


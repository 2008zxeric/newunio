import React, { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useToast } from '../components/Toast';
import {
  Package, Globe, Image as ImageIcon, Eye,
  TrendingUp, TrendingDown, DollarSign,
  ArrowUpRight, RefreshCw, AlertCircle,
  MessageSquare, Plus, Minus, Search,
  Save, X, Warehouse,
  Receipt, Coins, ShoppingCart, CreditCard, BarChart3, ArrowRight, ClipboardCheck, LayoutDashboard
} from 'lucide-react';
import { productService, countryService, bannerService, inventoryService, purchaseService, salesService, reviewService, financeRecordService, peekAdminCache } from '../../lib/dataService';
import type { Product } from '../../lib/database.types';
import { SERIES_INFO } from '../../lib/database.types';
import type { SeriesCode } from '../../lib/database.types';
import { isPieceUnit, parseSizeToMl, INBOUND_SIZES_ML, INBOUND_SIZES_PIECE, SALES_SIZES_ML, SALES_SIZES_PIECE, getReferencePrice } from '../lib/specUtils';
import { matchProduct } from '../../lib/searchUtils';
import { CommerceKpi, parsePaypalUsd } from '../components/CommerceKpi';
import { SalesTrend, type TrendPoint } from '../components/SalesTrend';
import { CommerceAnalytics } from '../components/CommerceAnalytics';
import { FunnelAnalytics } from '../components/FunnelAnalytics';
import { supabase } from '../../lib/supabase';
import { adminTokens } from '../lib/adminTokens';
import { needsAttention, needsStockNotice } from '../lib/productAttention';
import { needsPaymentVerify, duplicatePaymentRefs } from '../../lib/paymentCompliance';

interface StatCard {
  title: string;
  value: number | string;
  icon: React.ElementType;
  color: string;
  bgColor: string;
  trend?: { value: string; up: boolean };
  linkTo?: string;
  detailType?: 'revenue' | 'expense' | 'stock';
  badge?: string;
  badgePulse?: boolean;
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // 移动端底栏「待办」直达队列（UX-1）
  useEffect(() => {
    if (searchParams.get('focus') === 'todo') {
      document.getElementById('admin-todo')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [searchParams]);
  const { success, error, warning } = useToast();
  const [stats, setStats] = useState<StatCard[]>([]);
  const [loading, setLoading] = useState(() => !peekAdminCache('products:all'));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [recentProducts, setRecentProducts] = useState<any[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>(() => peekAdminCache<Product[]>('products:all') || []);
  // ---- P0 第二批：待办队列 + KPI 日期切换 ----
  const [kpiDays, setKpiDays] = useState(30);
  const [todo, setTodo] = useState({ attention: 0, stockNotice: 0, toShip: 0, toVerify: 0, pendingReviews: 0, oldestToShipHours: 0 });
  // UX-2 首屏 4 卡 + 趋势：近30天订单原始行，区间在渲染时按 kpiDays 切
  const [orderRows, setOrderRows] = useState<any[]>([]);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [ordersFailed, setOrdersFailed] = useState(false);

  // ---- 财务摘要 ----
  const [financeSummary, setFinanceSummary] = useState({
    totalSales: 0, totalPurchases: 0,
    totalOtherIncome: 0, totalOtherExpenses: 0,
    pendingReimburse: 0, totalStockMl: 0, lowStockCount: 0,
  });
  // ---- 详情弹窗 ----
  const [detailModal, setDetailModal] = useState<{ type: 'revenue' | 'expense' | 'stock' } | null>(null);

  // ---- 快速入库/出库共享模块 ----
  const [showQuickIn, setShowQuickIn] = useState(false);
  const [showQuickOut, setShowQuickOut] = useState(false);
  const [quickProductId, setQuickProductId] = useState('');
  const [quickProduct, setQuickProduct] = useState<Product | null>(null);
  const [quickSize, setQuickSize] = useState('');
  const [quickCost, setQuickCost] = useState('');
  const [quickAmount, setQuickAmount] = useState('');
  const [quickSupplier, setQuickSupplier] = useState('');
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickKeyword, setQuickKeyword] = useState('');
  // IME 组字状态：true 时输入框变为非受控（浏览器完全控制），防止 React 与 IME 冲突导致乱码
  const [isComposing, setIsComposing] = useState(false);

  const loadStats = async () => {
    try {
      if (!peekAdminCache('products:all')) setLoading(true);
      setLoadError(null);

      // === 快速查询（并行，不阻塞） ===
      const since30 = new Date(Date.now() - 30 * 864e5).toISOString();
      // 性能专项：待审计数与订单查询并入并行组（原串行多等两轮往返）
      const [products, countries, banners, reviewResult, pStats, sStats, fStats, pendingReviews, orderRes] = await Promise.all([
        productService.getAll(),
        countryService.getAll(),
        bannerService.getAll(),
        reviewService.getAll().catch(() => ({ data: [], total: 0 })),
        purchaseService.getDashboardStats(),
        salesService.getDashboardStats(),
        financeRecordService.getDashboardStats(),
        reviewService.countPending().catch(() => 0),
        Promise.resolve(
          supabase.from('orders').select('id,status,note,total_price,created_at,currency,revenue_amount,refund_amount,payment_status,payment_channel,payment_ref,paid_amount,paid_currency').gte('created_at', since30).limit(1000)
        ).catch(() => ({ data: null, error: new Error('orders') } as any)),
      ]);
      setAllProducts(products);

      const activeProducts = products.filter(p => p.is_active).length;
      const activeCountries = countries.filter(c => c.is_active).length;
      const totalReviews = reviewResult.total;
      // 待审口径：按 status='pending' 全量计数；待办：待关注 / 待发货 / 待核销
      const rows: any[] = !orderRes.error && Array.isArray(orderRes.data) ? orderRes.data : [];
      setOrdersFailed(!!orderRes.error);
      setOrderRows(rows);
      setOrdersLoaded(true);
      const toShipRows = rows.filter((o: any) => ['paid', 'prepared'].includes(o.status));
      const oldestToShipHours = toShipRows.length
        ? Math.floor((Date.now() - Math.min(...toShipRows.map((o: any) => new Date(o.created_at).getTime()))) / 36e5)
        : 0;
      setTodo({
        attention: products.filter(needsAttention).length,
        stockNotice: products.filter(needsStockNotice).length,
        toShip: toShipRows.length,
        toVerify: (() => {
          const mapped = rows.map((o: any) => ({
            id: o.id, items: [], totalPrice: Number(o.total_price || 0), wechatId: '',
            status: o.status, note: o.note || undefined, currency: o.currency || undefined,
            revenueAmount: o.revenue_amount != null ? Number(o.revenue_amount) : undefined,
            refundAmount: Number(o.refund_amount || 0),
            paymentStatus: o.payment_status || undefined, paymentChannel: o.payment_channel || undefined,
            paymentRef: o.payment_ref || undefined,
            paidAmount: o.paid_amount != null ? Number(o.paid_amount) : undefined,
            paidCurrency: o.paid_currency || undefined,
            createdAt: o.created_at,
          }));
          const dup = duplicatePaymentRefs(mapped as any);
          return mapped.filter((o: any) => needsPaymentVerify(o, dup)).length;
        })(),
        pendingReviews,
        oldestToShipHours,
      });

      const totalSales = sStats.totalRevenue;
      const totalPurchases = pStats.totalCost;
      const totalOtherIncome = fStats.totalIncome;
      const totalOtherExpenses = fStats.totalExpense;
      const pendingReimburse = pStats.pendingReimburse + fStats.pendingReimburse;

      // 先渲染（库存显示"加载中"）
      setFinanceSummary({ totalSales, totalPurchases, totalOtherIncome, totalOtherExpenses, pendingReimburse, totalStockMl: -1, lowStockCount: -1 });

      const totalRevenue = totalSales + totalOtherIncome;
      const totalExpense = totalPurchases + totalOtherExpenses;

      setStats([
        { title: '总产品数', value: products.length, icon: Package, color: '#4A7C59', bgColor: 'rgba(74,124,89,0.12)', trend: { value: `${activeProducts} 上架`, up: true }, linkTo: '/admin/products' },
        { title: '国家/地区', value: countries.length, icon: Globe, color: '#1C39BB', bgColor: 'rgba(28,57,187,0.1)', trend: { value: `${activeCountries} 激活`, up: true }, linkTo: '/admin/countries' },
        { title: '评价审核', value: `${pendingReviews} 待审`, icon: MessageSquare, color: '#D4AF37', bgColor: 'rgba(212,175,55,0.12)', trend: { value: `共 ${totalReviews} 条`, up: true }, linkTo: '/admin/reviews' },
        { title: '库存预警', value: '加载中…', icon: AlertCircle, color: '#E85D3B', bgColor: 'rgba(232,93,59,0.1)', linkTo: '/admin/inventory?tab=overview' },
        { title: '海报/Banner', value: banners.length, icon: ImageIcon, color: '#7BA689', bgColor: 'rgba(123,166,137,0.15)', linkTo: '/admin/banners' },
        { title: '总收入', value: `¥${totalRevenue.toLocaleString()}`, icon: TrendingUp, color: '#059669', bgColor: 'rgba(5,150,105,0.1)', trend: { value: `销售 ¥${totalSales.toLocaleString()}`, up: true }, badge: '点击看明细' },
        { title: '总费用', value: `¥${totalExpense.toLocaleString()}`, icon: TrendingDown, color: '#DC2626', bgColor: 'rgba(220,38,38,0.08)', trend: { value: `进货 ¥${totalPurchases.toLocaleString()}`, up: false }, badge: '点击看明细' },
        { title: '剩余库存', value: '加载中…', icon: Warehouse, color: '#6366F1', bgColor: 'rgba(99,102,241,0.1)' },
        { title: '待报销', value: pendingReimburse, icon: Receipt, color: '#F59E0B', bgColor: 'rgba(245,158,11,0.12)', trend: pendingReimburse > 0 ? { value: `${pendingReimburse} 条记录`, up: false } : { value: '全部完成 ✓', up: true }, linkTo: '/admin/inventory?tab=reimburse' },
      ]);

      setRecentProducts(products.slice(-5).reverse());
      setLoading(false);

      // === 后台异步：库存数据（慢查询不阻塞页面渲染） ===
      inventoryService.getAllSummaries()
        .then(result => {
          const lowStockCount = result.filter((s: any) => s.current_stock_ml > 0 && s.current_stock_ml < 10).length;
          const totalStockMl = result.reduce((s: number, r: any) => s + (Number(r.current_stock_ml) || 0), 0);
          setFinanceSummary(prev => ({ ...prev, totalStockMl, lowStockCount }));
          setStats(prev => prev.map(stat => {
            if (stat.title === '库存预警') return {
              ...stat, value: lowStockCount,
              trend: lowStockCount > 0 ? { value: `${lowStockCount} 个产品`, up: false } : undefined,
            };
            if (stat.title === '剩余库存') return {
              ...stat, value: `${totalStockMl}ml`,
              trend: { value: `${lowStockCount} 低库存`, up: lowStockCount === 0 },
            };
            return stat;
          }));
        })
        .catch(() => {
          setFinanceSummary(prev => ({ ...prev, totalStockMl: 0, lowStockCount: 0 }));
        });
    } catch (err) {
      console.error('加载仪表盘数据失败:', err);
      setLoadError((err as Error).message || '加载失败');
    } finally {
      setLoading(false);
    }
  };

  const [refreshKey, setRefreshKey] = useState(0);
  const refreshAll = () => { setRefreshKey((k) => k + 1); loadStats(); };

  useEffect(() => {
    loadStats();
  }, []);

  // 快速操作框 — 搜索产品（matchProduct 自动处理中英文+拼音）
  // 组字期间显示全部产品（不过滤），组字完成后正常过滤
  const filteredQuickProds = useMemo(() => {
    if (!quickKeyword || isComposing) return allProducts.slice(0, 10);
    const kw = quickKeyword.toLowerCase().trim();
    if (!kw) return allProducts.slice(0, 10);
    return allProducts.filter(p => matchProduct(p, kw)).slice(0, 8);
  }, [allProducts, quickKeyword, isComposing]);

  const selectQuickProduct = (p: Product) => {
    setQuickProductId(p.id);
    setQuickProduct(p);
    setQuickKeyword('');
    setQuickSize('');
    setQuickCost('');
    setQuickAmount('');
    setQuickSupplier('');
  };

  // 判断是否香系列
  const isJing = quickProduct?.series_code === 'jing';
  const inSizes = isJing ? INBOUND_SIZES_PIECE : INBOUND_SIZES_ML;
  const outSizes = isJing ? SALES_SIZES_PIECE : SALES_SIZES_ML;

  const handleQuickPurchase = async () => {
    if (!quickProductId || !quickSize || !quickCost) {
      warning('请选择产品、规格和成本价！'); return;
    }
    setQuickLoading(true);
    try {
      const volMl = isJing ? 0 : parseSizeToMl(quickSize);
      await purchaseService.create({
        product_id: quickProductId,
        purchase_date: new Date().toISOString().split('T')[0],
        volume_ml: volMl,
        unit_cost: parseFloat(quickCost),
        supplier_code: quickSupplier || null,
      });
      success('✅ 入库成功！');
      setShowQuickIn(false);
      resetQuickForm();
      await loadStats();
    } catch (err: any) {
      error('入库失败：' + (err.message || err));
    } finally {
      setQuickLoading(false);
    }
  };

  const handleQuickSale = async () => {
    if (!quickProductId || !quickSize || !quickAmount) {
      warning('请选择产品、规格和售价！'); return;
    }
    setQuickLoading(true);
    try {
      const volMl = isJing ? 0 : parseSizeToMl(quickSize);
      const total = parseFloat(quickAmount);
      await salesService.create({
        product_id: quickProductId,
        sale_date: new Date().toISOString().split('T')[0],
        volume_ml: volMl,
        total_amount: total,
        sale_price: volMl > 0 ? total / volMl : total,
      });
      success('✅ 出库成功！');
      setShowQuickOut(false);
      resetQuickForm();
      await loadStats();
    } catch (err: any) {
      error('出库失败：' + (err.message || err));
    } finally {
      setQuickLoading(false);
    }
  };

  const resetQuickForm = () => {
    setQuickProductId('');
    setQuickProduct(null);
    setQuickSize('');
    setQuickCost('');
    setQuickAmount('');
    setQuickSupplier('');
    setQuickKeyword('');
  };

  const closeAllQuick = () => {
    setShowQuickIn(false);
    setShowQuickOut(false);
    resetQuickForm();
  };

  // ---- UX-2 首屏口径：区间营收（人民币）+ PayPal 实收（美元）分开，不混加 ----
  const isPaidRow = (o: any) => o.status !== 'cancelled' &&
    (['paid', 'prepared', 'shipped', 'delivered'].includes(o.status) || String(o.note || '').includes('PayPal 已付款'));
  const rangeRows = orderRows.filter((o) => Date.now() - new Date(o.created_at).getTime() <= kpiDays * 864e5);
  const rangePaid = rangeRows.filter(isPaidRow);
  const rangeRevenueCny = rangePaid.filter((o) => o.currency !== 'USD').reduce((sum, o) => sum + (Number(o.total_price) || 0), 0); // USD 单不进人民币合计
  const rangePaypalUsd = rangePaid.reduce((sum, o) => sum + parsePaypalUsd(o.note), 0);
  const trendPoints: TrendPoint[] = (() => {
    const byDay = new Map<string, TrendPoint>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 864e5);
      const key = d.toISOString().slice(0, 10);
      byDay.set(key, { date: key, revenueCny: 0, orders: 0 });
    }
    orderRows.filter(isPaidRow).forEach((o) => {
      const key = String(o.created_at).slice(0, 10);
      const cur = byDay.get(key);
      if (cur) { if (o.currency !== 'USD') cur.revenueCny += Number(o.total_price) || 0; cur.orders += 1; }
    });
    return [...byDay.values()];
  })();
  const todoTotal = todo.toVerify + todo.toShip + todo.attention + todo.pendingReviews +
    (financeSummary.lowStockCount > 0 ? financeSummary.lowStockCount : 0) + financeSummary.pendingReimburse;

  // ---- 处理卡片点击 ----
  const handleCardClick = (stat: StatCard) => {
    if (stat.title === '总收入') setDetailModal({ type: 'revenue' });
    else if (stat.title === '总费用') setDetailModal({ type: 'expense' });
    else if (stat.title === '剩余库存') setDetailModal({ type: 'stock' });
    else if (stat.linkTo) navigate(stat.linkTo);
  };

  // ---- Detail Modal ----
  const DetailModal = () => {
    if (!detailModal) return null;
    const { totalSales, totalPurchases, totalOtherIncome, totalOtherExpenses, totalStockMl, lowStockCount } = financeSummary;
    const totalRevenue = totalSales + totalOtherIncome;
    const totalExpense = totalPurchases + totalOtherExpenses;
    return (
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/20 backdrop-blur-sm" onClick={() => setDetailModal(null)}>
        <div className="bg-white rounded-2xl shadow-2xl w-[95vw] max-w-md max-h-[85vh] flex flex-col border border-[#E0ECE0] overflow-hidden" onClick={e => e.stopPropagation()}>
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E0ECE0]"><div className="flex items-center gap-2.5">{detailModal.type === 'revenue' ? <TrendingUp size={20} className="text-emerald-600" /> : detailModal.type === 'expense' ? <TrendingDown size={20} className="text-red-500" /> : <Warehouse size={20} className="text-indigo-500" />}<h3 className="font-bold text-[#1A2E1A] text-base">{detailModal.type === 'revenue' ? '总收构成' : detailModal.type === 'expense' ? '总费用构成' : '库存概况'}</h3></div><button onClick={() => setDetailModal(null)} className="p-1.5 text-[#9AAA9A] hover:text-[#5C725C] rounded-lg hover:bg-[#F4F7F4]"><X size={18} /></button></div>
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {detailModal.type === 'revenue' && (<>
              <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100"><div className="flex items-center justify-between mb-2"><span className="text-sm text-emerald-700 font-medium flex items-center gap-1.5"><ShoppingCart size={15} /> 销售收入</span><span className="text-lg font-bold text-emerald-700">¥{totalSales.toLocaleString()}</span></div><button onClick={() => { navigate('/admin/inventory?tab=sales'); setDetailModal(null); }} className="text-xs text-emerald-600 hover:underline flex items-center gap-1"><ArrowRight size={10} /> 查看销售明细</button></div>
              <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-100"><div className="flex items-center justify-between mb-2"><span className="text-sm text-amber-700 font-medium flex items-center gap-1.5"><Coins size={15} /> 其它收入</span><span className="text-lg font-bold text-amber-700">¥{totalOtherIncome.toLocaleString()}</span></div><button onClick={() => { navigate('/admin/inventory?tab=finance&type=income'); setDetailModal(null); }} className="text-xs text-amber-600 hover:underline flex items-center gap-1"><ArrowRight size={10} /> 查看其它收入明细</button></div>
              <div className="p-4 rounded-xl bg-white border border-[#E0ECE0]"><div className="flex items-center justify-between"><span className="text-sm text-[#1A2E1A] font-bold">合计总收入</span><span className="text-xl font-bold text-emerald-600">¥{totalRevenue.toLocaleString()}</span></div></div>
            </>)}
            {detailModal.type === 'expense' && (<>
              <div className="p-4 rounded-xl bg-red-50/50 border border-red-100"><div className="flex items-center justify-between mb-2"><span className="text-sm text-red-700 font-medium flex items-center gap-1.5"><ShoppingCart size={15} /> 进货成本</span><span className="text-lg font-bold text-red-700">¥{totalPurchases.toLocaleString()}</span></div><button onClick={() => { navigate('/admin/inventory?tab=purchases'); setDetailModal(null); }} className="text-xs text-red-600 hover:underline flex items-center gap-1"><ArrowRight size={10} /> 查看进货明细</button></div>
              <div className="p-4 rounded-xl bg-orange-50/50 border border-orange-100"><div className="flex items-center justify-between mb-2"><span className="text-sm text-orange-700 font-medium flex items-center gap-1.5"><CreditCard size={15} /> 其它支出</span><span className="text-lg font-bold text-orange-700">¥{totalOtherExpenses.toLocaleString()}</span></div><button onClick={() => { navigate('/admin/inventory?tab=finance&type=expense'); setDetailModal(null); }} className="text-xs text-orange-600 hover:underline flex items-center gap-1"><ArrowRight size={10} /> 查看其它支出明细</button></div>
              <div className="p-4 rounded-xl bg-white border border-[#E0ECE0]"><div className="flex items-center justify-between"><span className="text-sm text-[#1A2E1A] font-bold">合计总费用</span><span className="text-xl font-bold text-red-500">¥{totalExpense.toLocaleString()}</span></div></div>
              <div className="p-4 rounded-xl bg-white border border-[#E0ECE0]"><div className="flex items-center justify-between"><span className="text-sm text-[#1A2E1A] font-bold">毛利润</span><span className={`text-xl font-bold ${totalRevenue - totalExpense >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>¥{(totalRevenue - totalExpense).toLocaleString()}</span></div></div>
            </>)}
            {detailModal.type === 'stock' && (<>
              <div className="p-4 rounded-xl bg-indigo-50/50 border border-indigo-100"><div className="flex items-center justify-between mb-2"><span className="text-sm text-indigo-700 font-medium flex items-center gap-1.5"><BarChart3 size={15} /> 总库存量</span><span className="text-lg font-bold text-indigo-700">{totalStockMl}ml</span></div></div>
              <div className="p-4 rounded-xl bg-red-50/50 border border-red-100"><div className="flex items-center justify-between mb-2"><span className="text-sm text-red-700 font-medium flex items-center gap-1.5"><AlertCircle size={15} /> 低库存预警</span><span className="text-lg font-bold text-red-700">{lowStockCount} 个</span></div></div>
              <div className="p-4 rounded-xl bg-white border border-[#E0ECE0]"><div className="flex items-center justify-between mb-3"><span className="text-sm text-[#1A2E1A] font-bold">快捷操作</span></div><div className="grid grid-cols-2 gap-2"><button onClick={() => { navigate('/admin/inventory?tab=overview'); setDetailModal(null); }} className="py-2.5 px-3 rounded-xl bg-[#EEF4EF] text-sm text-[#4A7C59] font-medium hover:bg-[#E0ECE0] flex items-center justify-center gap-1.5"><BarChart3 size={14} /> 库存总览</button><button onClick={() => { navigate('/admin/products'); setDetailModal(null); }} className="py-2.5 px-3 rounded-xl bg-[#EEF4EF] text-sm text-[#4A7C59] font-medium hover:bg-[#E0ECE0] flex items-center justify-center gap-1.5"><Package size={14} /> 产品管理</button></div></div>
            </>)}
          </div>
        </div>
      </div>
    );
  };

  // ---- Quick Modal (共享) ----
  const QuickModal = ({ mode }: { mode: 'in' | 'out' }) => {
    const isIn = mode === 'in';
    const sizes = isIn ? inSizes : outSizes;
    const title = isIn ? '快速入库' : '快速出库';
    const color = isIn ? '#4A7C59' : '#D4AF37';
    return (
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/20 backdrop-blur-sm" onClick={closeAllQuick}>
        <div className="bg-white rounded-2xl shadow-2xl w-[95vw] sm:w-[90vw] max-w-lg max-h-[90vh] sm:max-h-[85vh] flex flex-col border border-[#E0ECE0] p-3 sm:p-0" onClick={e => e.stopPropagation()}>
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E0ECE0]">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ backgroundColor: color + '18' }}>
                {isIn ? <Plus size={18} style={{ color }} /> : <Minus size={18} style={{ color }} />}
              </div>
              <h3 className="font-bold text-[#1A2E1A]">{title}</h3>
            </div>
            <button onClick={closeAllQuick} className="p-1.5 text-[#9AAA9A] hover:text-[#5C725C] rounded-lg hover:bg-[#F4F7F4]">
              <X size={18} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* 产品选择 */}
            <div>
              <label className="block text-xs font-bold text-[#5C725C] mb-1.5">选择产品</label>
              {!quickProduct ? (
                <div className="space-y-2">
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9AAA9A]" />
                    <input
                      value={isComposing ? undefined : quickKeyword}
                      onChange={(e) => { if (!isComposing) setQuickKeyword(e.target.value); }}
                      onCompositionStart={() => setIsComposing(true)}
                      onCompositionEnd={(e) => { setIsComposing(false); setQuickKeyword(e.currentTarget.value); }}
                      placeholder="搜索产品名称或代码..."
                      className="w-full pl-9 pr-3 py-2.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded-lg text-sm text-[#1A2E1A] placeholder:text-[#9AAA9A] outline-none focus:border-[color] touch-btn"
                      autoFocus
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1 border border-[#E0ECE0] rounded-lg p-1 w-full sm:max-w-none">
                    {filteredQuickProds.map(p => (
                      <button
                        key={p.id}
                        onClick={() => selectQuickProduct(p)}
                        className="w-full text-left px-3 py-2 rounded-lg text-sm text-[#1A2E1A] hover:bg-[#F4F7F4] transition-colors flex items-center gap-2"
                      >
                        {p.image_url && <img src={p.image_url} loading="lazy" decoding="async" className="w-6 h-6 rounded object-cover" alt="" />}
                        <span className="flex-1 truncate">{p.name_cn}</span>
                        <span className="text-[10px] text-[#9AAA9A]">{SERIES_INFO[p.series_code as SeriesCode]?.slogan?.split('/')[0]}</span>
                      </button>
                    ))}
                    {filteredQuickProds.length === 0 && (
                      <p className="text-xs text-[#9AAA9A] text-center py-4">未找到匹配产品</p>
                    )}

                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 px-3 py-2.5 bg-[#F4F7F4] rounded-lg">
                  {quickProduct.image_url && <img loading="lazy" decoding="async" src={quickProduct.image_url} className="w-8 h-8 rounded object-cover" alt="" />}
                  <div className="flex-1">
                    <p className="text-sm font-medium text-[#1A2E1A]">{quickProduct.name_cn}</p>
                    <p className="text-[10px] text-[#9AAA9A]">{quickProduct.name_en} · {SERIES_INFO[quickProduct.series_code as SeriesCode]?.name_cn}</p>
                  </div>
                  <button onClick={resetQuickForm} className="text-xs text-[#4A7C59] hover:underline">换一个</button>
                </div>
              )}
            </div>

            {/* 规格选择 */}
            {quickProduct && (
              <>
                <div>
                  <label className="block text-xs font-bold text-[#5C725C] mb-1.5">
                    规格 {isJing && <span className="text-[#D4AF37] font-normal">（香系列用个/件/套）</span>}
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-2">
                    {sizes.map(s => (
                      <button
                        key={s}
                        onClick={() => { setQuickSize(s); if (isIn && isJing) setQuickCost('0'); }}
                        className={`py-2 rounded-lg text-sm font-medium transition-all border ${
                          quickSize === s
                            ? 'bg-[#4A7C59] text-white border-[#4A7C59] shadow-sm'
                            : 'bg-white text-[#5C725C] border-[#D5E2D5] hover:border-[#4A7C59]/40'
                        }`}
                      >{s}</button>
                    ))}
                  </div>
                </div>

                {isIn ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#5C725C] mb-1.5">
                        成本价 {isJing ? '(¥/个)' : '(¥/ml)'}
                      </label>
                      <input
                        type="number" step="0.01" min="0"
                        value={quickCost}
                        onChange={e => setQuickCost(e.target.value)}
                        placeholder="0.00"
                        className="w-full px-3 py-2.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded-lg text-sm text-[#1A2E1A] outline-none focus:border-[#4A7C59]/50 touch-btn"
                      />
                      {quickSize && !isJing && (
                        <p className="text-[10px] text-[#9AAA9A] mt-1">参考：¥{getReferencePrice(quickProduct, quickSize, false).toFixed(2)}/ml</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#5C725C] mb-1.5">供货商（可选）</label>
                      <input
                        type="text"
                        value={quickSupplier}
                        onChange={e => setQuickSupplier(e.target.value)}
                        placeholder="供货商代码"
                        className="w-full px-3 py-2.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded-lg text-sm text-[#1A2E1A] outline-none focus:border-[#4A7C59]/50 touch-btn"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-[#5C725C] mb-1.5">
                      销售总价 {isJing ? '(¥)' : '(¥)'}
                    </label>
                    <input
                      type="number" step="0.01" min="0"
                      value={quickAmount}
                      onChange={e => setQuickAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded-lg text-sm text-[#1A2E1A] outline-none focus:border-[#D4AF37]/50 touch-btn"
                    />
                    {quickSize && !isJing && (
                      <p className="text-[10px] text-[#9AAA9A] mt-1">参考售价：¥{getReferencePrice(quickProduct, quickSize, false).toFixed(2)}/ml</p>
                    )}
                  </div>
                )}

                <button
                  onClick={isIn ? handleQuickPurchase : handleQuickSale}
                  disabled={quickLoading || !quickSize || (isIn && !quickCost) || (!isIn && !quickAmount)}
                  className="w-full py-3 rounded-xl text-white text-sm font-bold tracking-wider transition-all disabled:opacity-50"
                  style={{ backgroundColor: color }}
                >
                  {quickLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <RefreshCw size={14} className="animate-spin" /> 处理中...
                    </span>
                  ) : (
                    <span className="flex items-center justify-center gap-2">
                      {isIn ? <Plus size={16} /> : <Minus size={16} />}
                      {isIn ? '确认入库' : '确认出库'}
                    </span>
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-label="看板加载中">
        <div className="h-10 w-64 rounded-lg animate-pulse" style={{ backgroundColor: adminTokens.cream }} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-card animate-pulse" style={{ backgroundColor: adminTokens.cream }} />)}
        </div>
        <div className="h-40 rounded-card animate-pulse" style={{ backgroundColor: adminTokens.cream }} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="h-44 rounded-card animate-pulse" style={{ backgroundColor: adminTokens.cream }} />
          <div className="h-44 rounded-card animate-pulse" style={{ backgroundColor: adminTokens.cream }} />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-[#1A2E1A]">控制台</h2>
          <p className="text-sm text-[#6B856B] mt-1">欢迎回来。</p>
        </div>
        <div className="rounded-2xl bg-red-50 border border-red-200 p-6 text-center">
          <AlertCircle size={32} className="mx-auto mb-3 text-red-400" />
          <p className="text-sm text-red-600 font-medium mb-2">加载数据失败</p>
          <p className="text-xs text-red-400 mb-4">{loadError}</p>
          <button onClick={refreshAll} className="px-4 py-2 bg-[#4A7C59] text-white text-sm rounded-xl hover:bg-[#3D6B4A]">
            重新加载
          </button>
        </div>
        <CommerceKpi refreshKey={refreshKey} />
        <CommerceAnalytics refreshKey={refreshKey} />
        <FunnelAnalytics refreshKey={refreshKey} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* UX-2 第一层：标题行（取代深色品牌横幅）+ 日期切换 */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2.5 mr-auto">
          <LayoutDashboard size={20} style={{ color: adminTokens.inkText }} />
          <h2 className="text-xl font-bold" style={{ color: adminTokens.inkText }}>工作台</h2>
          <span className="text-xs" style={{ color: adminTokens.muted }}>
            {new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })}
          </span>
        </div>
        <div className="flex items-center gap-1.5" role="group" aria-label="经营区间">
          {[{ d: 1, label: '今日' }, { d: 7, label: '近7天' }, { d: 30, label: '近30天' }].map(opt => (
            <button key={opt.d} onClick={() => setKpiDays(opt.d)}
              className="px-3 py-1.5 rounded-full text-xs font-medium border transition-all"
              style={kpiDays === opt.d
                ? { backgroundColor: adminTokens.ink, color: '#fff', borderColor: adminTokens.ink }
                : { backgroundColor: adminTokens.paper, color: adminTokens.muted, borderColor: adminTokens.border }}>
              {opt.label}
            </button>
          ))}
        </div>
        <button onClick={() => navigate('/admin/products?new=1')}
          className="flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-bold text-white"
          style={{ backgroundColor: adminTokens.ink }}>
          <Plus size={13} /> 新建商品
        </button>
        <button onClick={refreshAll} aria-label="刷新数据"
          className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs border bg-white"
          style={{ color: adminTokens.muted, borderColor: adminTokens.border }}>
          <RefreshCw size={13} /> 刷新
        </button>
      </div>

      {/* UX-2 第一层 4 卡：营收 / 订单 / 待办 / 异常 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: `${kpiDays === 1 ? '今日' : `近${kpiDays}天`}销售额`,
            value: ordersFailed ? '加载失败' : ordersLoaded ? `¥${rangeRevenueCny.toLocaleString()} / $${rangePaypalUsd.toFixed(2)}` : '…',
            sub: '分币种汇总不混加 · 中国 CNY / 美国 USD',
            to: '/admin/orders', alert: false,
          },
          {
            label: `${kpiDays === 1 ? '今日' : `近${kpiDays}天`}订单`,
            value: ordersFailed ? '—' : ordersLoaded ? `${rangeRows.length} 单` : '…',
            sub: `已付款 ${rangePaid.length} 单`,
            to: '/admin/orders', alert: false,
          },
          {
            label: '待我处理',
            value: `${todoTotal} 项`,
            sub: todoTotal > 0 ? '点开下方队列逐项处理' : '今日无待办',
            to: '#todo', alert: todoTotal > 0,
          },
          {
            label: '异常',
            value: `${todo.attention} 款`,
            sub: `阻断级待关注 · 库存提示 ${todo.stockNotice} 款（口径待确认）`,
            to: '/admin/products?attention=1', alert: todo.attention > 0,
          },
        ].map((c) => (
          <button key={c.label}
            onClick={() => c.to === '#todo'
              ? document.getElementById('admin-todo')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              : navigate(c.to)}
            className="motion-card text-left p-4 rounded-card bg-white hover:shadow-md transition-shadow"
            style={{ border: `1px solid ${c.alert ? adminTokens.amber : adminTokens.border}` }}>
            <p className="text-[11px] font-bold tracking-wider" style={{ color: adminTokens.muted }}>{c.label}</p>
            <p className="text-2xl font-bold mt-1.5 tabular-nums" style={{ color: c.alert ? adminTokens.warning : adminTokens.inkText }}>{c.value}</p>
            <p className="text-[11px] mt-1 tabular-nums" style={{ color: adminTokens.muted }}>{c.sub}</p>
          </button>
        ))}
      </div>

      {/* UX-2 第二层：分级待办队列（红>橙>黄>灰；库存提示不进待办计数） */}
      {(() => {
        const items = [
          { level: 'red', label: '待核销订单', count: todo.toVerify, unit: '单', to: '/admin/orders?status=pending', hint: '已付款未核销/对账异常，堵履约' },
          { level: todo.oldestToShipHours > 24 ? 'red' : 'orange', label: '待发货订单', count: todo.toShip, unit: '单', to: '/admin/orders?status=prepared', hint: todo.oldestToShipHours > 0 ? `最老已等 ${todo.oldestToShipHours} 小时` : '已付款待配货/待发货' },
          { level: 'orange', label: '待关注商品（阻断级）', count: todo.attention, unit: '款', to: '/admin/products?attention=1', hint: '已下架/缺价/缺图/缺英文名/功效宣称合规，调整后重新上架' },
          { level: 'yellow', label: '低库存预警', count: financeSummary.lowStockCount > 0 ? financeSummary.lowStockCount : 0, unit: '款', to: '/admin/inventory?tab=overview', hint: '0<库存<10ml' },
          { level: 'grey', label: '待审核评价', count: todo.pendingReviews, unit: '条', to: '/admin/reviews', hint: 'status=pending' },
          { level: 'grey', label: '待报销', count: financeSummary.pendingReimburse, unit: '条', to: '/admin/inventory?tab=reimburse', hint: '待审批' },
        ].filter(i => i.count > 0);
        const dot = { red: adminTokens.danger, orange: adminTokens.warning, yellow: adminTokens.amber, grey: adminTokens.grey } as Record<string, string>;
        return (
          <div id="admin-todo" className="rounded-card p-5 scroll-mt-20 bg-white" style={{ border: `1px solid ${adminTokens.border}` }}>
            <h3 className="font-bold text-base mb-2" style={{ color: adminTokens.inkText }}>待我处理</h3>
            {items.length === 0 ? (
              <p className="text-sm" style={{ color: adminTokens.muted }}>
                今日无待办 ✓{todo.stockNotice > 0 ? `（另有库存提示 ${todo.stockNotice} 款，库存口径待确认，不计待办）` : ''}
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: adminTokens.border }}>
                {items.map(item => (
                  <button key={item.label} onClick={() => navigate(item.to)}
                    className="w-full flex items-center gap-3 py-2.5 text-left hover:opacity-80 transition-opacity">
                    <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: dot[item.level] }} />
                    <span className="text-sm font-medium" style={{ color: adminTokens.text }}>{item.label}</span>
                    <span className="text-sm font-bold tabular-nums" style={{ color: dot[item.level] }}>{item.count} {item.unit}</span>
                    <span className="text-xs hidden sm:inline" style={{ color: adminTokens.muted }}>{item.hint}</span>
                    <ArrowRight size={14} className="ml-auto" style={{ color: adminTokens.muted }} />
                  </button>
                ))}
                {todo.stockNotice > 0 && (
                  <button onClick={() => navigate('/admin/products?attention=stock')}
                    className="w-full flex items-center gap-3 py-2.5 text-left hover:opacity-80 transition-opacity">
                    <span className="w-2 h-2 rounded-full flex-shrink-0 border" style={{ borderColor: adminTokens.grey }} />
                    <span className="text-sm" style={{ color: adminTokens.muted }}>库存提示（不计待办）</span>
                    <span className="text-sm font-bold tabular-nums" style={{ color: adminTokens.grey }}>{todo.stockNotice} 款</span>
                    <span className="text-xs hidden sm:inline" style={{ color: adminTokens.muted }}>上架无库存，库存口径待确认后定性</span>
                    <ArrowRight size={14} className="ml-auto" style={{ color: adminTokens.muted }} />
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* UX-2 第三层：趋势 + 热销 Top5 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch">
        <SalesTrend points={trendPoints} loaded={ordersLoaded} failed={ordersFailed} />
        <CommerceAnalytics refreshKey={refreshKey} limit={5} hotOnly products={allProducts} />
      </div>

      {/* 以下为原有模块折叠下沉（不删）：成交分析 / 财务统计 / 快速出入库 / 快捷操作 / 最近产品 */}
      <details className="rounded-card bg-white" style={{ border: `1px solid ${adminTokens.border}` }}>
        <summary className="px-5 py-3.5 text-sm font-bold cursor-pointer" style={{ color: adminTokens.inkText }}>成交分析与漏斗</summary>
        <div className="px-5 pb-5 space-y-6">
          <CommerceKpi refreshKey={refreshKey} days={kpiDays} />
          <CommerceAnalytics refreshKey={refreshKey} products={allProducts} />
          <FunnelAnalytics refreshKey={refreshKey} />
        </div>
      </details>
      <details className="rounded-card bg-white" style={{ border: `1px solid ${adminTokens.border}` }}>
        <summary className="px-5 py-3.5 text-sm font-bold cursor-pointer" style={{ color: adminTokens.inkText }}>财务与库存统计</summary>
        <div className="px-5 pb-5">

      {/* 统计卡片 — 响应式3列 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {stats.map((stat, idx) => {
          const Icon = stat.icon;
          const isClickable = stat.title === '总收入' || stat.title === '总费用' || stat.title === '剩余库存' || !!stat.linkTo;
          return (
            <div
              key={idx}
              onClick={() => isClickable && handleCardClick(stat)}
              className={`motion-card group relative p-4 rounded-2xl bg-white border ${
                isClickable ? 'cursor-pointer hover:shadow-md hover:border-[#D5E2D5]' : ''
              } ${stat.title === '待报销' && financeSummary.pendingReimburse > 0 ? 'border-amber-300 ring-1 ring-amber-200' : 'border-[#E0ECE0]'}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[11px] font-semibold text-[#5C725C] uppercase tracking-wider">{stat.title}</p>
                    {stat.badge && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#EEF4EF] text-[#4A7C59] font-medium">{stat.badge}</span>}
                    {stat.title === '待报销' && financeSummary.pendingReimburse > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 font-bold animate-pulse">
                        <ClipboardCheck size={10} /> 待处理
                      </span>
                    )}
                  </div>
                  <p className="text-2xl font-bold text-[#1A2E1A] mt-1.5 leading-tight">{stat.value}</p>
                </div>
                <div 
                  className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: stat.bgColor }}
                >
                  <Icon size={20} style={{ color: stat.color }} />
                </div>
              </div>
              {stat.trend && (
                <div className={`flex items-center gap-1 mt-2 text-[10px] ${stat.trend.up ? 'text-green-600' : 'text-red-500'}`}>
                  {stat.trend.up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                  <span>{stat.trend.value}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

        </div>
      </details>
      <details className="rounded-card bg-white" style={{ border: `1px solid ${adminTokens.border}` }}>
        <summary className="px-5 py-3.5 text-sm font-bold cursor-pointer" style={{ color: adminTokens.inkText }}>快速出入库与快捷操作</summary>
        <div className="px-5 pb-5 space-y-6">
      {/* 快速入库/出库 + 快捷操作 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 快速入库/出库 共享模块 */}
        <div className="p-6 rounded-2xl bg-white border border-[#E0ECE0]">
          <h3 className="text-lg font-semibold text-[#1A2E1A] mb-4 flex items-center gap-2">
            <Warehouse size={20} className="text-[#4A7C59]" />
            快速出入库
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => { setShowQuickIn(true); setShowQuickOut(false); resetQuickForm(); }}
              className="group p-5 rounded-xl border-2 border-dashed border-[#4A7C59]/30 hover:border-[#4A7C59] bg-[#F2F7F3] hover:bg-[#E8F3EC] transition-all duration-200 text-center"
            >
              <div className="w-10 h-10 rounded-xl bg-[#4A7C59]/10 flex items-center justify-center mx-auto mb-2 group-hover:scale-110 transition-transform">
                <Plus size={22} className="text-[#4A7C59]" />
              </div>
              <p className="font-semibold text-[#1A2E1A] text-sm">快速入库</p>
              <p className="text-[10px] text-[#8AA08A] mt-1">进货登记，香系列用个/件/套</p>
            </button>
            <button
              onClick={() => { setShowQuickOut(true); setShowQuickIn(false); resetQuickForm(); }}
              className="group p-5 rounded-xl border-2 border-dashed border-[#D4AF37]/30 hover:border-[#D4AF37] bg-[#FCF9F0] hover:bg-[#F9F4E3] transition-all duration-200 text-center"
            >
              <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 flex items-center justify-center mx-auto mb-2 group-hover:scale-110 transition-transform">
                <Minus size={22} className="text-[#D4AF37]" />
              </div>
              <p className="font-semibold text-[#1A2E1A] text-sm">快速出库</p>
              <p className="text-[10px] text-[#8AA08A] mt-1">销售登记，自动匹配规格</p>
            </button>
          </div>
        </div>

        {/* 快捷操作 */}
        <div className="p-6 rounded-2xl bg-white border border-[#E0ECE0]">
          <h3 className="text-lg font-semibold text-[#1A2E1A] mb-4">快捷操作</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { label: '添加产品', desc: '直达新建表单', to: '/admin/products?new=1', color: '#4A7C59' },
              { label: '添加国家', desc: '新增国家/地区', to: '/admin/countries', color: '#1C39BB' },
              { label: '库存利润', desc: '完整进销存管理', to: '/admin/inventory', color: '#7BA689' },
              { label: '图片库', desc: '后台图片管理', to: '/admin/images', color: '#7B9EA8' },
              { label: '报销管理', desc: '审批报销记录', to: '/admin/inventory?tab=reimburse', color: '#F59E0B' },
            ].map((action, idx) => (
              <Link
                key={idx}
                to={action.to}
                className="group p-4 rounded-xl border border-[#E0ECE0] hover:border-[#D5E2D5] bg-[#F2F7F3] hover:bg-[#EEF4EF] transition-all duration-200"
              >
                <div className="flex items-center gap-2 mb-1">
                  <ArrowUpRight size={16} style={{ color: action.color }} />
                  <span className="font-medium text-sm text-[#1A2E1A] group-hover:text-[#1A2E1A]">{action.label}</span>
                </div>
                <p className="text-xs text-[#8AA08A] pl-5">{action.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* 最近产品 */}
      <div className="p-6 rounded-2xl bg-white border border-[#E0ECE0]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-[#1A2E1A]">最近产品</h3>
          <Link to="/admin/products" className="text-xs text-[#4A7C59] hover:text-[#3D6B4A] transition-colors">
            查看全部 →
          </Link>
        </div>
        {recentProducts.length === 0 ? (
          <p className="text-sm text-[#8AA08A] text-center py-8">暂无产品数据，请先导入或手动添加</p>
        ) : (
          <div className="space-y-2">
            {recentProducts.map((product) => (
              <div
                key={product.id}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-[#F8FAF8] hover:bg-[#EEF4EF] transition-colors"
              >
                {product.image_url && (
                  <img src={product.image_url} alt="" loading="lazy" decoding="async" className="w-8 h-8 rounded-md object-cover" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-[#1A2E1A] truncate">{product.name_cn}</p>
                  <p className="text-xs text-[#8AA08A] truncate">{product.name_en || product.code}</p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                  product.is_active 
                    ? 'bg-green-500/15 text-green-600' 
                    : 'bg-[#E0ECE0] text-[#6B856B]'
                }`}>
                  {product.is_active ? '上架' : '下架'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 快速入库/出库 Modal */}
      {showQuickIn && <QuickModal mode="in" />}
      {showQuickOut && <QuickModal mode="out" />}
      {detailModal && <DetailModal />}

        </div>
      </details>

      {/* 移动端底部安全区域填充 */}
      <div className="mobile-bottom-pad" />
    </div>
  );
}

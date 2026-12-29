// 商品编辑表单 V4（UX-3 从 ProductList 巨型文件拆出，行为不变）
// 含共享类型/常量/流水账子编辑器；列表页 import 使用。
import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  Plus, Search, Edit2, ChevronRight, Package, X, Zap, Clock, Settings2,
  Star, Globe, Box, ShoppingCart, DollarSign, BarChart3, ArrowDownLeft,
  ArrowUpRight, Receipt, Eye, ExternalLink, Save, Link2,
} from 'lucide-react';
import type { Series, Country } from '../../lib/database.types';
import { useToast } from '../components/Toast';
import ImageUploadField from '../components/ImageUploadField';

// ============================================
// 常量定义
// ============================================

export const COMMON_ORIGINS = [
  '法国', '意大利', '印度', '澳大利亚', '埃及',
  '摩洛哥', '马达加斯加', '德国', '保加利亚',
  '中国', '美国', '英国', '巴西',
];

// 入库规格（元/和/生系列 — ml）
export const INBOUND_SIZES_ML = ['5ml', '10ml', '15ml', '30ml', '50ml', '100ml', '500ml', '1000ml'];
// 香系列规格（个/件/套）
export const INBOUND_SIZES_PIECE = ['1个', '1件', '1套', '5个', '10件'];

// 销售规格（元/和/生）
export const SALES_SIZES_ML = ['5ml', '10ml', '15ml', '30ml', '50ml', '100ml'];
// 香系列销售规格
export const SALES_SIZES_PIECE = ['1个', '1件', '1套'];

// 判断是否为香系列（器物，非ml计量）
export function isJingSeries(category: string): boolean {
  return category === 'aesthetic' || category === 'meditation';
}

// ============================================
// 流水账数据类型
// ============================================

export interface InboundEntry {
  id: string;                    // 临时ID（前端生成）
  date: string;                  // 进货日期
  size: string;                  // 规格
  qty: number;                   // 数量
  unitPrice: number;             // 单价(¥)
  supplier: string;              // 供应商
  totalMl: number;               // 折合ml（香系列=0或按换算）
  totalCost: number;             // 小计¥
}

export interface SalesEntry {
  id: string;
  date: string;                  // 销售日期
  size: string;                  // 销售规格
  qty: number;                   // 数量
  unitPrice: number;             // 实际售价(¥)
  totalMl: number;               // 折合ml
  totalRevenue: number;          // 小计¥
}

export interface OtherCostEntry {
  id: string;
  date: string;                  // 发生日期
  category: string;              // 成本类别
  amount: number;                // 金额(¥)
  description: string;           // 说明
}

export const COST_CATEGORIES = [
  '包装印刷', '物流运输', '营销推广', '样品损耗',
  '设备折旧', '场地租金', '人工成本', '税费', '其他',
];

// ============================================
// 产品表单 — V4 进销存完整版
// ============================================

export interface ProductForm {
  // === 栏目一：基础信息 ===
  display_name: string;
  name_cn: string;
  name_en: string;
  scientific_name: string;
  category: string;
  image_url: string;

  element: string;
  origin: string;
  extraction_method: string;
  short_desc: string;
  description: string;

  // === 栏目二：进销存流水账 ===
  // 销售定价（各规格售价）
  price_5ml: string;
  price_10ml: string;
  price_15ml: string;
  price_30ml: string;
  price_50ml: string;
  price_100ml: string;
  price_piece: string;            // 香系列单件售价

  // 入库流水
  inboundRecords: InboundEntry[];
  // 出库流水
  salesRecords: SalesEntry[];
  // 其他成本
  otherCosts: OtherCostEntry[];

  // === 累计统计（自动计算）===
  total_inbound_ml: string;
  total_sales_ml: string;
  remaining_ml: string;
  total_cost: string;
  total_revenue: string;
  total_profit: string;

  // === 高级 ===
  code: string;
  benefits: string;
  usage: string;
  narrative: string;
  alice_lab: string;
  specification: string;
  xiaohongshu_url: string;
  similar_ids: string;
  gallery_urls: string;
  sort_order: string;
  admin_note: string;             // 后台内部备注（仅管理员可见）
  is_active: boolean;
}

export const emptyForm = (): ProductForm => ({
  display_name: '', name_cn: '', name_en: '', scientific_name: '',
  category: '', image_url: '', code: '',
  element: '', origin: '', extraction_method: '', short_desc: '', description: '',

  // 定价
  price_5ml: '', price_10ml: '', price_15ml: '', price_30ml: '', price_50ml: '', price_100ml: '', price_piece: '',
  // 流水账
  inboundRecords: [],
  salesRecords: [],
  otherCosts: [],

  // 累计
  total_inbound_ml: '0', total_sales_ml: '0', remaining_ml: '0',
  total_cost: '0', total_revenue: '0', total_profit: '0',
  benefits: '', usage: '', narrative: '', alice_lab: '',
  specification: '', xiaohongshu_url: '', similar_ids: '', gallery_urls: '',
  sort_order: '0', admin_note: '', is_active: false, // UX-5 新建默认草稿，不再默认上架
});

// 生成临时ID
let tempIdCounter = 0;
export const genTempId = () => `temp_${Date.now()}_${++tempIdCounter}`;

// ============================================
// 子分类 → 系列映射
// ============================================

export const CATEGORY_SERIES_MAP: Record<string, { seriesCode: string; seriesName: string; label: string }> = {
  jin:       { seriesCode: 'yuan',  seriesName: '元', label: '金' },
  mu:        { seriesCode: 'yuan',  seriesName: '元', label: '木' },
  shui:      { seriesCode: 'yuan',  seriesName: '元', label: '水' },
  huo:       { seriesCode: 'yuan',  seriesName: '元', label: '火' },
  tu:        { seriesCode: 'yuan',  seriesName: '元', label: '土' },
  body:      { seriesCode: 'he',    seriesName: '和', label: '身体' },
  mind:      { seriesCode: 'he',    seriesName: '和', label: '心智' },
  soul:      { seriesCode: 'he',    seriesName: '和', label: '灵魂' },
  clear:     { seriesCode: 'sheng', seriesName: '生', label: '清净' },
  nourish:   { seriesCode: 'sheng', seriesName: '生', label: '润养' },
  soothe:    { seriesCode: 'sheng', seriesName: '生', label: '舒缓' },
  aesthetic:  { seriesCode: 'jing',  seriesName: '香', label: '芳香美学' },
  meditation: { seriesCode: 'jing',  seriesName: '香', label: '凝思之物' },
};

// 各系列对应的子分类选项（用于产品录入页动态下拉）
const SERIES_CATEGORIES_OPTIONS: Record<string, { value: string; label: string }[]> = {
  yuan: [
    { value: 'fire', label: '🔥 Fire · 火（花）' },
    { value: 'metal', label: '🛡️ Metal · 金（果实/种子）' },
    { value: 'wood', label: '🌲 Wood · 木（木质/树皮）' },
    { value: 'water', label: '💧 Water · 水（叶/草）' },
    { value: 'earth', label: '⛰️ Earth · 土（根/树脂）' },
    { value: 'base', label: '🧴 Base · 基础油' },
  ],
  he: [
    { value: 'body', label: '身体 Body' },
    { value: 'mind', label: '心智 Mind' },
    { value: 'soul', label: '灵魂 Soul' },
  ],
  sheng: [
    { value: 'clear', label: '清净 Clear' },
    { value: 'nourish', label: '润养 Nourish' },
    { value: 'soothe', label: '舒缓 Soothe' },
  ],
  jing: [
    { value: 'aesthetic', label: '芳香美学 Aesthetic' },
    { value: 'meditation', label: '凝思之物 Meditation' },
  ],
};

// 元系列子分类 → 五行元素映射（选子分类时自动同步 element 字段）
export const CATEGORY_TO_ELEMENT: Record<string, string> = {
  jin: '金', mu: '木', shui: '水', huo: '火', tu: '土',
};

// 解析规格字符串为数值
export function parseSizeToMl(sizeStr: string): number {
  if (!sizeStr || sizeStr.includes('个') || sizeStr.includes('件') || sizeStr.includes('套')) return 0;
  const match = sizeStr.match(/(\d+)/);
  return match ? parseInt(match[1]) : 0;
}

// 获取单位标签
export function getUnitLabel(category: string): string {
  return isJingSeries(category) ? '件' : 'ml';
}

// 格式化日期
export const todayStr = () => new Date().toISOString().split('T')[0];


// ============================================
// V4 表单 — 进销存完整版（UX优化版）
// ============================================

const SECTION_NAV = [
  { id: 'sec-basic',   label: '基础信息', color: '#D4AF37', bg: 'bg-amber-50/60' },
  { id: 'sec-price',   label: '销售定价', color: '#60A5FA', bg: 'bg-blue-50/60' },
  { id: 'sec-inbound', label: '入库记录', color: '#4ADE80', bg: 'bg-green-50/60' },
  { id: 'sec-sales',   label: '出库记录', color: '#FB923C', bg: 'bg-orange-50/60' },
  { id: 'sec-cost',    label: '其他成本', color: '#FBBF24', bg: 'bg-yellow-50/60' },
  { id: 'sec-summary', label: '汇总面板', color: '#34D399', bg: 'bg-emerald-50/60' },
  { id: 'sec-advanced',label: '高级选项', color: '#9CA3AF', bg: 'bg-gray-50/60' },
];

const PAGE_SIZE = 10;

export function ProductEditFormV4({
  form, setForm, series, countries, saving, onSave, onCancel, isNew,
  existingCodes, calcTotals, editingId, productBoundCountries,
}: {
  form: ProductForm;
  setForm: React.Dispatch<React.SetStateAction<ProductForm>>;
  series: Series[];
  countries: Country[];
  saving: boolean;
  onSave: () => void;
  onCancel: () => void;
  isNew: boolean;
  existingCodes: string[];
  calcTotals: (f: ProductForm) => {
    totalInbound: number; totalSales: number; remaining: number;
    totalCost: number; totalRevenue: number; profit: number;
  };
  editingId: string | null;
  productBoundCountries: Record<string, string[]>;
}) {
  const { warning } = useToast();
  const [advancedOpen, setAdvancedOpen] = useState(false);
  
  const [activeSection, setActiveSection] = useState('sec-basic');

  // 入库/出库分页
  const [inboundPage, setInboundPage] = useState(1);
  const [salesPage, setSalesPage] = useState(1);

  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const currentCategoryInfo = form.category ? CATEGORY_SERIES_MAP[form.category] : null;
  const isJing = isJingSeries(form.category);
  const unit = getUnitLabel(form.category);
  const totals = calcTotals(form);

  const updateField = (field: keyof ProductForm, value: string | boolean) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  // 分页数据
  const inboundPaginated = useMemo(() => {
    const totalPages = Math.ceil(form.inboundRecords.length / PAGE_SIZE) || 1;
    const page = Math.min(inboundPage, totalPages);
    const start = (page - 1) * PAGE_SIZE;
    return { records: form.inboundRecords.slice(start, start + PAGE_SIZE), totalPages, page };
  }, [form.inboundRecords, inboundPage]);

  const salesPaginated = useMemo(() => {
    const totalPages = Math.ceil(form.salesRecords.length / PAGE_SIZE) || 1;
    const page = Math.min(salesPage, totalPages);
    const start = (page - 1) * PAGE_SIZE;
    return { records: form.salesRecords.slice(start, start + PAGE_SIZE), totalPages, page };
  }, [form.salesRecords, salesPage]);

  // 滚动监听高亮当前模块
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: '-30% 0px -60% 0px', threshold: 0 }
    );
    SECTION_NAV.forEach(s => {
      const el = sectionRefs.current[s.id];
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const scrollToSection = (id: string) => {
    const el = sectionRefs.current[id];
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // 保存单条入库记录（乐观更新 + 提示）
  const saveSingleInbound = async (record: InboundEntry, allRecords: InboundEntry[]) => {
    // 更新本地状态
    setForm(prev => ({ ...prev, inboundRecords: allRecords }));
    const t = calcTotals({ ...form, inboundRecords: allRecords });
    warning(`✅ 入库记录已保存\n规格：${record.size} × ${record.qty}\n金额：¥${record.totalCost.toFixed(2)}\n剩余库存：${t.remaining}${unit}`);
  };

  const saveSingleSales = async (record: SalesEntry, allRecords: SalesEntry[]) => {
    setForm(prev => ({ ...prev, salesRecords: allRecords }));
    warning(`✅ 销售记录已保存\n规格：${record.size} × ${record.qty}\n收入：¥${record.totalRevenue.toFixed(2)}`);
  };

  return (
    <div className="relative">

      {/* ====== 固定左侧导航栏 ====== */}
      <div className="hidden md:flex fixed left-4 top-24 z-40 flex-col gap-1.5 bg-white/95 backdrop-blur-md rounded-2xl border border-[#E0ECE0] shadow-lg p-2.5 min-w-[88px]">
        {/* Logo */}
        <div className="flex items-center gap-1.5 px-1 pb-1.5 mb-0.5 border-b border-[#E0ECE0]">
          <div className="w-6 h-6 rounded-md bg-[#4A7C59]/20 flex items-center justify-center flex-shrink-0">
            {isNew ? <Zap size={12} className="text-[#4A7C59]" /> : <Edit2 size={12} className="text-[#4A7C59]" />}
          </div>
          <span className="text-[10px] font-semibold text-[#1A2E1A] leading-tight">{isNew ? '添加产品' : '编辑产品'}</span>
        </div>

        {/* 模块导航按钮（竖向） */}
        {SECTION_NAV.map(sec => (
          <button
            key={sec.id}
            onClick={() => scrollToSection(sec.id)}
            className={`w-full px-2 py-1.5 rounded-xl text-[11px] font-medium transition-all text-left ${
              activeSection === sec.id
                ? 'text-white shadow-sm'
                : 'text-[#6B856B] hover:bg-[#F2F7F3]'
            }`}
            style={activeSection === sec.id ? { backgroundColor: sec.color } : {}}
          >
            {sec.label}
          </button>
        ))}

        <div className="border-t border-[#E0ECE0] mt-1 pt-1.5 flex flex-col gap-1.5">
          {/* 跳转到前台产品页 */}
          {editingId && (
            <a
              href={`https://unioaroma.com/#${btoa(JSON.stringify({ v: 'product', p: { productId: editingId } }))}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] text-[#1C39BB] hover:bg-blue-50 transition-colors"
              title="在浏览器中打开前台产品页"
            >
              <ExternalLink size={11} />
              <span>打开前台产品</span>
            </a>
          )}

          {/* 保存主按钮 */}
          <button onClick={onSave} disabled={saving}
            className="w-full flex items-center justify-center gap-1 px-2 py-1.5 bg-[#4A7C59] hover:bg-[#3D6B4A] text-white text-[11px] font-medium rounded-xl transition-colors disabled:opacity-50">
            {saving ? <SpinIcon /> : <Save size={11} />}
            {isNew ? '创建' : '保存'}
          </button>

          {/* 取消按钮 */}
          <button onClick={onCancel}
            className="w-full flex items-center justify-center gap-1 px-2 py-1.5 text-[#9AAA9A] hover:bg-gray-50 text-[11px] rounded-xl transition-colors">
            <X size={11} />
            取消
          </button>
        </div>
      </div>

      {/* ====== 表单主体（右侧留空给侧边栏） ====== */}
      <div className="pl-28 space-y-5">

        {/* 顶部返回栏 */}
        <div className="flex items-center gap-3">
          <button onClick={onCancel} className="flex items-center gap-1.5 text-sm text-[#5C725C] hover:text-[#1A2E1A] transition-colors">
            <ChevronRight size={14} className="rotate-180" /> 返回列表
          </button>
          <span className="text-[#9AAA9A]">|</span>
          <span className="text-sm text-[#8AA08A]">
            {isNew ? '添加新产品' : `编辑：${form.name_cn || ''}`}
          </span>
        </div>

        {/* ─── 📋 栏目一：基础信息 ─── */}
        <div id="sec-basic" ref={el => { sectionRefs.current['sec-basic'] = el; }}
          className={`rounded-2xl border border-[#D5E2D5] overflow-hidden transition-all ${SECTION_NAV[0].bg}`}>
          <div className="px-5 py-3 border-b border-[#E0ECE0] flex items-center gap-2">
            <div className="w-5 h-5 rounded-md flex items-center justify-center" style={{ backgroundColor: '#D4AF3730' }}>
              <Star size={12} className="text-[#D4AF37]" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: '#D4AF37' }}>栏目一：基础信息</span>
          </div>
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="前台展示名称 *" value={form.display_name} onChange={v => updateField('display_name', v)} placeholder="如：乳香（用户看到的名字）" required />
              <Field label="产品中文名 *" value={form.name_cn} onChange={v => updateField('name_cn', v)} placeholder="正式中文名" required />
              <Field label="英文名称" value={form.name_en} onChange={v => updateField('name_en', v)} placeholder="Frankincense" />
              <Field label="拉丁学名" value={form.scientific_name} onChange={v => updateField('scientific_name', v)} placeholder="Boswellia sacra" />
            </div>

            {/* 系列 + 子分类：先选系列，再选对应子分类 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 第一步：选系列 */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#5C725C]">系列 <span className="text-[#4A7C59]">*</span></label>
                <select value={currentCategoryInfo?.seriesCode || ''}
                  onChange={e => {
                    const sc = e.target.value;
                    if (!sc) {
                      // 清空系列 → 同时清空子分类
                      setForm(prev => ({ ...prev, category: '', element: '' }));
                    } else {
                      // 切换系列 → 清空子分类（让用户重新选）
                      setForm(prev => ({ ...prev, category: '', element: '' }));
                    }
                  }}
                  className="w-full bg-white border border-[#D5E2D5] rounded-lg px-3 py-2.5 text-sm text-[#1A2E1A] focus:border-[#4A7C59] outline-none">
                  <option value="">→ 选择系列...</option>
                  <option value="yuan">🔥 元 · 单方 / 元境生存原力</option>
                  <option value="he">⚗️ 合 · 复方 / 科学频率重构</option>
                  <option value="sheng">💧 生 · 纯露 / 植物生命之水</option>
                  <option value="jing">✨ 香 · 空间 / 极简芳香美学</option>
                </select>
              </div>

              {/* 第二步：选子分类（根据所选系列动态显示） */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#5C725C]">子分类 <span className="text-[#4A7C59]">*</span></label>
                {currentCategoryInfo?.seriesCode ? (
                  <select value={form.category} onChange={e => {
                    const newCat = e.target.value;
                    const newInfo = newCat ? CATEGORY_SERIES_MAP[newCat] : null;
                    // 元系列：子分类 = 五行元素，自动同步 element
                    const autoElement = newInfo?.seriesCode === 'yuan'
                      ? (CATEGORY_TO_ELEMENT[newCat] || '')
                      : '';
                    setForm(prev => ({ ...prev, category: newCat, element: autoElement }));
                  }}
                    className="w-full bg-white border border-[#D5E2D5] rounded-lg px-3 py-2.5 text-sm text-[#1A2E1A] focus:border-[#4A7C59] outline-none">
                    <option value="">→ 选择子分类...</option>
                    {SERIES_CATEGORIES_OPTIONS[currentCategoryInfo.seriesCode]?.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                ) : (
                  <div className="w-full bg-[#F2F7F3] border border-[#D5E2D5] rounded-lg px-3 py-2.5 text-sm text-[#9AAA9A]">
                    请先选择系列
                  </div>
                )}
                {currentCategoryInfo && (
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] ${isJing ? 'bg-purple-100 text-purple-500' : 'bg-amber-100 text-amber-600'}`}>
                    {currentCategoryInfo.seriesName}系列 · {currentCategoryInfo.label} {isJing ? '· 器物' : ''}
                  </span>
                )}
              </div>
            </div>

            {/* 产地（从国家库选择，写入 origin 文字字段） */}
            <OriginSelector
              countries={countries}
              currentOrigin={form.origin}
              onSelectOrigin={(name) => updateField('origin', name)}
              onClear={() => updateField('origin', '')}
            />

            {/* 被绑定国家（只读展示，需在国家管理页操作） */}
            {editingId && productBoundCountries[editingId]?.length > 0 && (
              <div className="rounded-xl bg-blue-500/5 border border-blue-200/40 p-3">
                <div className="flex items-center gap-1.5 text-xs text-blue-400/70 mb-2">
                  <Link2 size={12} /> 已被以下国家绑定
                  <span className="text-[10px] text-[#9AAA9A] ml-1">（在国家管理页操作）</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {productBoundCountries[editingId].map(name => (
                    <span key={name} className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-500/10 text-blue-300/80 rounded-lg text-xs">
                      <Globe size={10} /> {name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* 主图（产品缩略图/列表图）— 独立字段，不与相册同步 */}
            <ImageUploadField
              label="产品主图（列表缩略图）"
              value={form.image_url || ''}
              onChange={v => updateField('image_url', v)}
              uploadPrefix={`products/${form.code || 'product'}/main`}
              previewSize="w-20 h-20"
            />

            {/* 产品相册（独立于主图，最多4张） */}
            <ImageUploadField
              label="产品相册（详情页展示，最多4张）"
              value={form.gallery_urls?.split('\n').filter(Boolean)[0] || ''}
              onChange={v => {
                const urls = form.gallery_urls?.split('\n').filter(Boolean) || [];
                urls[0] = v;
                updateField('gallery_urls', urls.filter(Boolean).join('\n'));
              }}
              showGallery={true}
              onGalleryChange={v => updateField('gallery_urls', v)}
              galleryValue={form.gallery_urls}
              galleryMax={4}
              uploadPrefix={`products/${form.code || 'product'}/gallery`}
              previewSize="w-20 h-20"
            />

            {/* 折叠：更多 */}
            <CollapsibleSection icon={<Clock size={11} />} title="更多基础信息（五行/产地/描述）" defaultOpen={false}>
              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* 五行元素：仅元系列显示，自动跟随子分类 */}
                  {currentCategoryInfo?.seriesCode === 'yuan' && form.element && (
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-[#5C725C]">五行元素</label>
                      <div className="flex items-center gap-2 px-3 py-2.5 bg-[#D4AF37]/10 border border-[#D4AF37]/30 rounded-lg">
                        <span className="text-sm font-medium text-[#D4AF37]">{form.element}</span>
                        <span className="text-[10px] text-[#9AAA9A]">（跟随子分类）</span>
                      </div>
                    </div>
                  )}
                  <Field label="产地详情" value={form.origin} onChange={v => updateField('origin', v)} placeholder="法国普罗旺斯" />
                  <Field label="提炼方式" value={form.extraction_method} onChange={v => updateField('extraction_method', v)} placeholder="蒸馏/脂吸/压榨" />
                </div>
                <Field label="短描述" value={form.short_desc} onChange={v => updateField('short_desc', v)} placeholder="一句话特点..." />
                <TextArea label="内部备注（仅后台可见，前台不展示）" value={form.admin_note} onChange={v => updateField('admin_note', v)} rows={2} placeholder="如：供应商交期、批次注意事项、待跟进事项…" />
                <TextArea label="详细描述" value={form.description} onChange={v => updateField('description', v)} rows={2} placeholder="产品的完整故事..." />
              </div>
            </CollapsibleSection>
          </div>
        </div>

        {/* ─── 💰 栏目二：销售定价 ─── */}
        <div id="sec-price" ref={el => { sectionRefs.current['sec-price'] = el; }}
          className={`rounded-2xl border border-blue-200 overflow-hidden transition-all ${SECTION_NAV[1].bg}`}>
          <div className="px-5 py-3 border-b border-blue-100 flex items-center gap-2">
            <div className="w-5 h-5 rounded-md flex items-center justify-center bg-blue-100">
              <DollarSign size={12} className="text-blue-500" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-blue-500">栏目二：销售定价</span>
            <span className="text-[10px] text-blue-400/60 ml-2">设定各规格售价（出库时自动引用）</span>
          </div>
          <div className="p-5">
            {!isJing ? (
              <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
                {[['5ml', 'price_5ml'], ['10ml*', 'price_10ml'], ['15ml', 'price_15ml'], ['30ml', 'price_30ml'], ['50ml', 'price_50ml'], ['100ml', 'price_100ml']].map(([label, field]) => (
                  <div key={field}>
                    <label className="block text-[11px] font-medium text-[#7A967A] mb-1">{label}</label>
                    <input type="number" step="0.01" min="0"
                      value={form[field as keyof ProductForm] as string}
                      onChange={e => updateField(field as keyof ProductForm, e.target.value)}
                      placeholder="¥"
                      className="w-full px-3 py-2 bg-white border border-[#D5E2D5] rounded-lg text-sm text-blue-600 font-mono outline-none focus:border-blue-400 placeholder:text-[#9AAA9A]" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-end gap-4">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-[#7A967A] mb-1">单件售价 (¥)</label>
                  <input type="number" step="0.01" min="0" value={form.price_piece}
                    onChange={e => updateField('price_piece', e.target.value)} placeholder="388"
                    className="w-full px-3 py-2 bg-white border border-[#D5E2D5] rounded-lg text-sm text-purple-600 font-mono outline-none focus:border-purple-400" />
                </div>
                <div className="text-xs text-purple-400/60">香系列按件/套计量</div>
              </div>
            )}
          </div>
        </div>

        {/* ─── 📦 栏目三：入库记录 ─── */}
        <div id="sec-inbound" ref={el => { sectionRefs.current['sec-inbound'] = el; }}
          className={`rounded-2xl border border-green-200 overflow-hidden transition-all ${SECTION_NAV[2].bg}`}>
          <div className="px-5 py-3 border-b border-green-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-md flex items-center justify-center bg-green-100">
                <ArrowDownLeft size={12} className="text-green-500" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-green-500">栏目三：入库记录</span>
              <span className="text-[10px] text-green-400/60">{form.inboundRecords.length}条 · 共{totals.totalInbound}{unit}</span>
            </div>
          </div>
          <div className="p-5 space-y-3">
            <InboundRecordEditorV2
              records={form.inboundRecords}
              paginated={inboundPaginated}
              onChange={(records) => setForm(prev => ({ ...prev, inboundRecords: records }))}
              onPageChange={setInboundPage}
              onSave={saveSingleInbound}
              isJing={isJing}
            />
            <button type="button"
              onClick={() => {
                const newSize = isJing ? '1件' : '100ml';
                const newRecords = [...form.inboundRecords, { id: genTempId(), date: todayStr(), size: newSize, qty: 1, unitPrice: 0, supplier: '', totalMl: parseSizeToMl(newSize), totalCost: 0 }];
                setForm(prev => ({ ...prev, inboundRecords: newRecords }));
                setInboundPage(Math.ceil(newRecords.length / PAGE_SIZE));
              }}
              className="w-full py-2 border border-dashed border-green-300 rounded-xl text-green-500 hover:text-green-600 hover:border-green-400 text-sm transition-all flex items-center justify-center gap-2 bg-green-50/50">
              <Plus size={14} /> 添加入库记录
            </button>
          </div>
        </div>

        {/* ─── 🛒 栏目四：出库记录 ─── */}
        <div id="sec-sales" ref={el => { sectionRefs.current['sec-sales'] = el; }}
          className={`rounded-2xl border border-orange-200 overflow-hidden transition-all ${SECTION_NAV[3].bg}`}>
          <div className="px-5 py-3 border-b border-orange-100 flex items-center gap-2">
            <div className="w-5 h-5 rounded-md flex items-center justify-center bg-orange-100">
              <ArrowUpRight size={12} className="text-orange-500" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-orange-500">栏目四：出库/销售</span>
            <span className="text-[10px] text-orange-400/60">{form.salesRecords.length}条 · 共{totals.totalSales}{unit}</span>
          </div>
          <div className="p-5 space-y-3">
            <SalesRecordEditorV2
              records={form.salesRecords}
              paginated={salesPaginated}
              prices={{
                price_5ml: parseFloat(form.price_5ml) || 0, price_10ml: parseFloat(form.price_10ml) || 0,
                price_15ml: parseFloat(form.price_15ml) || 0, price_30ml: parseFloat(form.price_30ml) || 0,
                price_50ml: parseFloat(form.price_50ml) || 0, price_100ml: parseFloat(form.price_100ml) || 0,
                price_piece: parseFloat(form.price_piece) || 0,
              }}
              onChange={(records) => setForm(prev => ({ ...prev, salesRecords: records }))}
              onPageChange={setSalesPage}
              onSave={saveSingleSales}
              isJing={isJing}
            />
            <button type="button"
              onClick={() => {
                const defaultSize = isJing ? '1个' : '10ml';
                const defaultPrice = isJing ? (parseFloat(form.price_piece) || 0) : (parseFloat(form.price_10ml) || 0);
                const newRecords = [...form.salesRecords, { id: genTempId(), date: todayStr(), size: defaultSize, qty: 1, unitPrice: defaultPrice, totalMl: parseSizeToMl(defaultSize), totalRevenue: defaultPrice }];
                setForm(prev => ({ ...prev, salesRecords: newRecords }));
                setSalesPage(Math.ceil(newRecords.length / PAGE_SIZE));
              }}
              className="w-full py-2 border border-dashed border-orange-300 rounded-xl text-orange-500 hover:text-orange-600 hover:border-orange-400 text-sm transition-all flex items-center justify-center gap-2 bg-orange-50/50">
              <Plus size={14} /> 添加销售记录
            </button>
          </div>
        </div>

        {/* ─── 📎 栏目五：其他成本 ─── */}
        <div id="sec-cost" ref={el => { sectionRefs.current['sec-cost'] = el; }}
          className={`rounded-2xl border border-yellow-200 overflow-hidden transition-all ${SECTION_NAV[4].bg}`}>
          <div className="px-5 py-3 border-b border-yellow-100 flex items-center gap-2">
            <div className="w-5 h-5 rounded-md flex items-center justify-center bg-yellow-100">
              <Receipt size={12} className="text-yellow-600" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-yellow-600">栏目五：其他成本</span>
            <span className="text-[10px] text-yellow-400/60">{form.otherCosts.length}条 · ¥{(totals.totalCost - form.inboundRecords.reduce((s,r) => s+r.totalCost, 0)).toFixed(0)}</span>
          </div>
          <div className="p-5 space-y-3">
            <OtherCostEditorV2
              costs={form.otherCosts}
              onChange={(costs) => setForm(prev => ({ ...prev, otherCosts: costs }))}
            />
            <button type="button"
              onClick={() => setForm(prev => ({ ...prev, otherCosts: [...prev.otherCosts, { id: genTempId(), date: todayStr(), category: '包装印刷', amount: 0, description: '' }] }))}
              className="w-full py-2 border border-dashed border-yellow-300 rounded-xl text-yellow-600 hover:text-yellow-700 hover:border-yellow-400 text-sm transition-all flex items-center justify-center gap-2 bg-yellow-50/50">
              <Plus size={14} /> 添加其他成本
            </button>
          </div>
        </div>

        {/* ─── 📊 栏目六：汇总面板 ─── */}
        <div id="sec-summary" ref={el => { sectionRefs.current['sec-summary'] = el; }}
          className="rounded-2xl border border-emerald-200 bg-emerald-50/60 overflow-hidden">
          <div className="px-5 py-3 border-b border-emerald-100 flex items-center gap-2">
            <div className="w-5 h-5 rounded-md flex items-center justify-center bg-emerald-100">
              <BarChart3 size={12} className="text-emerald-500" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-500">实时汇总</span>
            <span className="text-[10px] text-emerald-400/60">自动计算 · 保存后生效</span>
          </div>
          <div className="p-5">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
              {[
                ['进货', totals.totalInbound, unit, 'text-green-600'],
                ['销售', totals.totalSales, unit, 'text-blue-600'],
                ['库存', totals.remaining, unit, totals.remaining < (isJing ? 5 : 50) ? 'text-red-500' : 'text-emerald-600'],
                ['成本', `¥${totals.totalCost.toFixed(0)}`, '', 'text-red-500'],
                ['收入', `¥${totals.totalRevenue.toFixed(0)}`, '', 'text-green-600'],
                ['利润', `¥${totals.profit.toFixed(0)}`, '', totals.profit >= 0 ? 'text-emerald-600 font-bold' : 'text-red-500 font-bold'],
              ].map(([label, val, u, cls]) => (
                <div key={String(label)} className="bg-white rounded-xl p-3 text-center border border-emerald-100">
                  <div className="text-[10px] text-[#9AAA9A] mb-1">{String(label)}</div>
                  <div className={`text-sm font-bold font-mono ${String(cls)}`}>{String(val)}<span className="text-[9px] font-normal opacity-50 ml-0.5">{String(u)}</span></div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ─── ⚙️ 高级选项 ─── */}
        <div id="sec-advanced" ref={el => { sectionRefs.current['sec-advanced'] = el; }}
          className="rounded-2xl border border-gray-200 bg-gray-50/60 overflow-hidden">
          <button type="button" onClick={() => setAdvancedOpen(!advancedOpen)}
            className="w-full px-5 py-3 flex items-center gap-2 text-left">
            <Settings2 size={13} className="text-gray-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">高级选项</span>
            <span className="text-[10px] text-gray-400 font-normal normal-case ml-2">(code/功效/小红书链接等)</span>
            <span className={`ml-auto transition-transform ${advancedOpen ? 'rotate-90' : ''}`}><ChevronRight size={12} /></span>
          </button>
          {advancedOpen && (
            <div className="px-5 pb-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="产品代码" value={form.code} onChange={v => updateField('code', v)} placeholder="留空自动生成" />
                <Field label="排序权重" value={form.sort_order} onChange={v => updateField('sort_order', v)} type="number" />
              </div>
              <Field label="小红书链接" value={form.xiaohongshu_url} onChange={v => updateField('xiaohongshu_url', v)} placeholder="https://xhslink.com/..." />
              <TextArea label="功效标签（逗号分隔）" value={form.benefits} onChange={v => updateField('benefits', v)} rows={2} />
              <TextArea label="使用说明" value={form.usage} onChange={v => updateField('usage', v)} rows={2} />
              <TextArea label="Alice Lab 日记" value={form.alice_lab} onChange={v => updateField('alice_lab', v)} rows={2} />
              <TextArea label="Eric 叙事日志" value={form.narrative} onChange={v => updateField('narrative', v)} rows={2} />
            </div>
          )}
        </div>

        {/* ====== 底部操作栏 ====== */}
        <div className="flex items-center justify-between bg-white rounded-2xl border border-[#D5E2D5] p-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.is_active} onChange={e => updateField('is_active', e.target.checked)} className="accent-[#4A7C59] w-4 h-4" />
            <span className="text-sm text-[#3D5C3D]">{form.is_active ? '✓ 已上架' : '○ 草稿'}</span>
          </label>
          <div className="flex items-center gap-3">
            <button onClick={onCancel} className="px-4 py-2 text-sm text-[#5C725C] hover:text-[#1A2E1A] rounded-xl hover:bg-[#EEF4EF] transition-colors">取消</button>
            <button onClick={onSave} disabled={saving}
              className="px-6 py-2.5 bg-[#4A7C59] text-white text-sm font-medium rounded-xl hover:bg-[#3D6B4A] disabled:opacity-50 flex items-center gap-2 transition-colors">
              {saving && <SpinIcon />}{isNew ? '✨ 创建产品' : '💾 保存全部'}
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}


// ============================================
// V2 入库记录编辑器 — 分页 + 单条保存
// ============================================

function InboundRecordEditorV2({ records, paginated, onChange, onPageChange, onSave, isJing }: {
  records: InboundEntry[];
  paginated: { records: InboundEntry[]; totalPages: number; page: number };
  onChange: (r: InboundEntry[]) => void;
  onPageChange: (p: number) => void;
  onSave: (record: InboundEntry, all: InboundEntry[]) => void | Promise<void>;
  isJing: boolean;
}) {
  const sizes = isJing ? INBOUND_SIZES_PIECE : INBOUND_SIZES_ML;

  const updateRecord = (id: string, field: keyof InboundEntry, value: any) => {
    onChange(records.map(r => {
      if (r.id !== id) return r;
      const updated = { ...r, [field]: value };
      updated.totalMl = parseSizeToMl(updated.size) * (updated.qty || 0);
      updated.totalCost = (updated.qty || 0) * (updated.unitPrice || 0);
      return updated;
    }));
  };

  if (records.length === 0) {
    return (
      <div className="text-center py-8 rounded-xl bg-white border border-dashed border-[#E0ECE0]">
        <ArrowDownLeft size={24} className="mx-auto mb-2 text-[#A8BAA8]" />
        <p className="text-sm text-[#8AA08A]">暂无入库记录</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {paginated.records.map((record) => (
        <div key={record.id} className="rounded-xl bg-white border border-green-100 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-green-500/60 flex items-center gap-1">
              <Box size={11} /> 入库 #{record.id.split('_')[1] || '?'}
            </span>
            <div className="flex items-center gap-2">
              <button onClick={() => onSave(record, records)}
                className="flex items-center gap-1 px-2.5 py-1 bg-green-500 hover:bg-green-600 text-white text-[10px] rounded-lg transition-colors shadow-sm">
                <Save size={9} /> 保存
              </button>
              <button onClick={() => onChange(records.filter(r => r.id !== record.id))}
                className="p-1 hover:bg-red-50 rounded text-red-400/40 hover:text-red-400 transition-colors">
                <X size={13} />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
            <div>
              <label className="block text-[10px] text-[#8AA08A] mb-0.5">日期</label>
              <input type="date" value={record.date}
                onChange={e => updateRecord(record.id, 'date', e.target.value)}
                className="w-full px-2 py-1.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded text-xs text-[#1A2E1A] outline-none focus:border-green-400" />
            </div>
            <div>
              <label className="block text-[10px] text-[#8AA08A] mb-0.5">规格</label>
              <select value={record.size}
                onChange={e => updateRecord(record.id, 'size', e.target.value)}
                className="w-full px-2 py-1.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded text-xs text-[#1A2E1A] outline-none focus:border-green-400">
                {sizes.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[#8AA08A] mb-0.5">数量</label>
              <input type="number" min="1" value={record.qty}
                onChange={e => updateRecord(record.id, 'qty', parseInt(e.target.value) || 0)}
                className="w-full px-2 py-1.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded text-xs text-[#1A2E1A] outline-none focus:border-green-400" />
            </div>
            <div>
              <label className="block text-[10px] text-[#8AA08A] mb-0.5">单价 (¥)</label>
              <input type="number" step="0.01" min="0" value={record.unitPrice || ''}
                onChange={e => updateRecord(record.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                className="w-full px-2 py-1.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded text-xs text-[#1A2E1A] font-mono outline-none focus:border-green-400" />
            </div>
            <div>
              <label className="block text-[10px] text-[#8AA08A] mb-0.5">供应商</label>
              <input type="text" value={record.supplier}
                onChange={e => updateRecord(record.id, 'supplier', e.target.value)}
                placeholder="名称/代码"
                className="w-full px-2 py-1.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded text-xs text-[#1A2E1A] outline-none focus:border-green-400 placeholder:text-[#9AAA9A]" />
            </div>
            <div>
              <label className="block text-[10px] text-[#8AA08A] mb-0.5">小计</label>
              <div className="px-2 py-1.5 bg-green-50 rounded text-xs font-mono text-green-600 font-medium">
                ¥{record.totalCost.toFixed(2)}<span className="text-[9px] opacity-60 ml-0.5">({record.totalMl}{isJing ? '' : 'ml'})</span>
              </div>
            </div>
          </div>
        </div>
      ))}
      {paginated.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-1">
          <button onClick={() => onPageChange(paginated.page - 1)} disabled={paginated.page <= 1}
            className="px-3 py-1 rounded text-xs text-[#6B856B] hover:bg-white border border-[#D5E2D5] disabled:opacity-30">‹ 上一页</button>
          <span className="text-xs text-[#9AAA9A]">{paginated.page} / {paginated.totalPages}</span>
          <button onClick={() => onPageChange(paginated.page + 1)} disabled={paginated.page >= paginated.totalPages}
            className="px-3 py-1 rounded text-xs text-[#6B856B] hover:bg-white border border-[#D5E2D5] disabled:opacity-30">下一页 ›</button>
          <span className="text-[10px] text-[#9AAA9A]">共{records.length}条</span>
        </div>
      )}
    </div>
  );
}


// ============================================
// V2 销售/出库记录编辑器 — 分页 + 单条保存
// ============================================

function SalesRecordEditorV2({ records, paginated, prices, onChange, onPageChange, onSave, isJing }: {
  records: SalesEntry[];
  paginated: { records: SalesEntry[]; totalPages: number; page: number };
  prices: { price_5ml: number; price_10ml: number; price_15ml: number; price_30ml: number; price_50ml: number; price_100ml: number; price_piece: number; };
  onChange: (r: SalesEntry[]) => void;
  onPageChange: (p: number) => void;
  onSave: (record: SalesEntry, all: SalesEntry[]) => void | Promise<void>;
  isJing: boolean;
}) {
  const sizes = isJing ? SALES_SIZES_PIECE : SALES_SIZES_ML;

  const getSuggestedPrice = (size: string): number => {
    if (isJing) return prices.price_piece || 0;
    const ml = parseSizeToMl(size);
    if (!ml || !prices.price_10ml) return 0;
    return Number((prices.price_10ml / 10 * ml).toFixed(1));
  };

  const updateRecord = (id: string, field: keyof SalesEntry, value: any) => {
    onChange(records.map(r => {
      if (r.id !== id) return r;
      const updated = { ...r, [field]: value };
      updated.totalMl = parseSizeToMl(updated.size) * (updated.qty || 0);
      updated.totalRevenue = (updated.qty || 0) * (updated.unitPrice || 0);
      return updated;
    }));
  };

  if (records.length === 0) {
    return (
      <div className="text-center py-8 rounded-xl bg-white border border-dashed border-[#E0ECE0]">
        <ArrowUpRight size={24} className="mx-auto mb-2 text-[#A8BAA8]" />
        <p className="text-sm text-[#8AA08A]">暂无销售记录</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {paginated.records.map((record) => (
        <div key={record.id} className="rounded-xl bg-white border border-orange-100 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-orange-500/60 flex items-center gap-1">
              <ShoppingCart size={11} /> 销售 #{record.id.split('_')[1] || '?'}
            </span>
            <div className="flex items-center gap-2">
              <button onClick={() => onSave(record, records)}
                className="flex items-center gap-1 px-2.5 py-1 bg-orange-500 hover:bg-orange-600 text-white text-[10px] rounded-lg transition-colors shadow-sm">
                <Save size={9} /> 保存
              </button>
              <button onClick={() => onChange(records.filter(r => r.id !== record.id))}
                className="p-1 hover:bg-red-50 rounded text-red-400/40 hover:text-red-400 transition-colors">
                <X size={13} />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
            <div>
              <label className="block text-[10px] text-[#8AA08A] mb-0.5">日期</label>
              <input type="date" value={record.date}
                onChange={e => updateRecord(record.id, 'date', e.target.value)}
                className="w-full px-2 py-1.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded text-xs text-[#1A2E1A] outline-none focus:border-orange-400" />
            </div>
            <div>
              <label className="block text-[10px] text-[#8AA08A] mb-0.5">规格</label>
              <select value={record.size}
                onChange={e => {
                  const ns = e.target.value;
                  updateRecord(record.id, 'size', ns);
                  const sg = getSuggestedPrice(ns);
                  if (sg) updateRecord(record.id, 'unitPrice', sg);
                }}
                className="w-full px-2 py-1.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded text-xs text-[#1A2E1A] outline-none focus:border-orange-400">
                {sizes.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[#8AA08A] mb-0.5">数量</label>
              <input type="number" min="1" value={record.qty}
                onChange={e => updateRecord(record.id, 'qty', parseInt(e.target.value) || 0)}
                className="w-full px-2 py-1.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded text-xs text-[#1A2E1A] outline-none focus:border-orange-400" />
            </div>
            <div>
              <label className="block text-[10px] text-[#8AA08A] mb-0.5">售价 (¥)</label>
              <input type="number" step="0.01" min="0" value={record.unitPrice || ''}
                onChange={e => updateRecord(record.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                className="w-full px-2 py-1.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded text-xs text-[#1A2E1A] font-mono outline-none focus:border-orange-400" />
            </div>
            <div>
              <label className="block text-[10px] text-[#8AA08A] mb-0.5">收入</label>
              <div className="px-2 py-1.5 bg-orange-50 rounded text-xs font-mono text-orange-600 font-medium">
                ¥{record.totalRevenue.toFixed(2)}
                {getSuggestedPrice(record.size) > 0 && record.unitPrice !== getSuggestedPrice(record.size) && (
                  <span className="text-[9px] text-[#A8BAA8] ml-1">建议¥{getSuggestedPrice(record.size)}</span>
                )}
              </div>
            </div>
          </div>
        </div>
      ))}
      {paginated.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-1">
          <button onClick={() => onPageChange(paginated.page - 1)} disabled={paginated.page <= 1}
            className="px-3 py-1 rounded text-xs text-[#6B856B] hover:bg-white border border-[#D5E2D5] disabled:opacity-30">‹ 上一页</button>
          <span className="text-xs text-[#9AAA9A]">{paginated.page} / {paginated.totalPages}</span>
          <button onClick={() => onPageChange(paginated.page + 1)} disabled={paginated.page >= paginated.totalPages}
            className="px-3 py-1 rounded text-xs text-[#6B856B] hover:bg-white border border-[#D5E2D5] disabled:opacity-30">下一页 ›</button>
          <span className="text-[10px] text-[#9AAA9A]">共{records.length}条</span>
        </div>
      )}
    </div>
  );
}


// ============================================
// V2 其他成本编辑器
// ============================================

function OtherCostEditorV2({ costs, onChange }: {
  costs: OtherCostEntry[]; onChange: (c: OtherCostEntry[]) => void;
}) {
  const updateCost = (id: string, field: keyof OtherCostEntry, value: any) => {
    onChange(costs.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  if (costs.length === 0) {
    return (
      <div className="text-center py-6 rounded-xl bg-white border border-dashed border-[#E0ECE0]">
        <Receipt size={22} className="mx-auto mb-2 text-[#A8BAA8]" />
        <p className="text-sm text-[#8AA08A]">暂无其他成本</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {costs.map((cost) => (
        <div key={cost.id} className="rounded-xl bg-white border border-yellow-100 p-3">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-yellow-500/60">{cost.category}</span>
            <button onClick={() => onChange(costs.filter(c => c.id !== cost.id))}
              className="p-1 hover:bg-red-50 rounded text-red-400/40 hover:text-red-400 ml-auto transition-colors">
              <X size={13} />
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2">
            <div>
              <label className="block text-[10px] text-[#8AA08A] mb-0.5">日期</label>
              <input type="date" value={cost.date}
                onChange={e => updateCost(cost.id, 'date', e.target.value)}
                className="w-full px-2 py-1.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded text-xs text-[#1A2E1A] outline-none focus:border-yellow-400" />
            </div>
            <div>
              <label className="block text-[10px] text-[#8AA08A] mb-0.5">类别</label>
              <select value={cost.category}
                onChange={e => updateCost(cost.id, 'category', e.target.value)}
                className="w-full px-2 py-1.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded text-xs text-[#1A2E1A] outline-none focus:border-yellow-400">
                {COST_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[#8AA08A] mb-0.5">金额 (¥)</label>
              <input type="number" step="0.01" min="0" value={cost.amount || ''}
                onChange={e => updateCost(cost.id, 'amount', parseFloat(e.target.value) || 0)}
                className="w-full px-2 py-1.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded text-xs text-[#1A2E1A] font-mono outline-none focus:border-yellow-400" />
            </div>
            <div>
              <label className="block text-[10px] text-[#8AA08A] mb-0.5">说明</label>
              <input type="text" value={cost.description}
                onChange={e => updateCost(cost.id, 'description', e.target.value)}
                placeholder="展会海报印刷..."
                className="w-full px-2 py-1.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded text-xs text-[#1A2E1A] outline-none focus:border-yellow-400 placeholder:text-[#9AAA9A]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}




// ============================================
// 产品前台预览弹窗
// ============================================

function ProductPreviewModal({ form, isJing, productId, onClose }: {
  form: ProductForm; isJing: boolean; productId: string; onClose: () => void;
}) {
  const catInfo = form.category ? CATEGORY_SERIES_MAP[form.category] : null;
  const benefits = form.benefits ? form.benefits.split(/[,，]/).filter(Boolean) : [];
  const galleryUrls = form.gallery_urls ? form.gallery_urls.split('\n').filter(Boolean) : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}>
        {/* 头部 */}
        <div className="sticky top-0 z-10 bg-white/90 backdrop-blur-md border-b border-[#E0ECE0] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#4A7C59]/20 flex items-center justify-center">
              <Eye size={16} className="text-[#4A7C59]" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#1A2E1A]">前台预览</h3>
              <p className="text-[10px] text-[#9AAA9A]">模拟用户在前台看到的产品页面</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-[#F2F7F3] rounded-xl text-[#6B856B]">
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* 产品图片 */}
          {form.image_url ? (
            <div className="aspect-square rounded-2xl overflow-hidden bg-[#F2F7F3]">
              <img loading="lazy" decoding="async" src={form.image_url} alt={form.display_name || form.name_cn}
                className="w-full h-full object-cover" />
            </div>
          ) : (
            <div className="aspect-square rounded-2xl bg-[#F2F7F3] border-2 border-dashed border-[#C8DDD0] flex items-center justify-center">
              <Package size={48} className="text-[#A8BAA8]" />
            </div>
          )}

          {/* 产品信息 */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              {catInfo && (
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${isJing ? 'bg-purple-100 text-purple-600' : 'bg-amber-100 text-amber-600'}`}>
                  {catInfo.seriesName} · {catInfo.label}
                </span>
              )}
              {form.is_active ? (
                <span className="px-2 py-0.5 rounded-full text-xs bg-green-100 text-green-600">上架</span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-400">草稿</span>
              )}
            </div>

            <h1 className="text-2xl font-bold text-[#1A2E1A]">{form.display_name || form.name_cn || '未命名产品'}</h1>
            {form.name_en && <p className="text-sm text-[#8AA08A] italic">{form.name_en}</p>}
            {form.scientific_name && <p className="text-xs text-[#A8BAA8] italic">{form.scientific_name}</p>}

            {/* 定价 */}
            <div className="flex flex-wrap gap-2 pt-2">
              {!isJing && form.price_5ml && <span className="px-3 py-1.5 bg-[#F2F7F3] rounded-lg text-sm text-[#3D5C3D]">5ml ¥{form.price_5ml}</span>}
              {!isJing && form.price_10ml && <span className="px-3 py-1.5 bg-[#4A7C59]/10 rounded-lg text-sm font-medium text-[#4A7C59]">10ml ¥{form.price_10ml} ★</span>}
              {!isJing && form.price_30ml && <span className="px-3 py-1.5 bg-[#F2F7F3] rounded-lg text-sm text-[#3D5C3D]">30ml ¥{form.price_30ml}</span>}
              {isJing && form.price_piece && <span className="px-3 py-1.5 bg-purple-50 rounded-lg text-sm font-medium text-purple-600">¥{form.price_piece}</span>}
            </div>

            {/* 功效 */}
            {benefits.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {benefits.map((b, i) => (
                  <span key={i} className="px-2 py-1 bg-[#F2F7F3] rounded-full text-xs text-[#5C725C]">{b}</span>
                ))}
              </div>
            )}

            {/* 描述 */}
            {form.short_desc && <p className="text-sm text-[#5C725C]">{form.short_desc}</p>}
            {form.description && <p className="text-sm text-[#6B856B] leading-relaxed">{form.description}</p>}

            {/* 产地/元素 */}
            {(form.origin || form.element) && (
              <div className="flex items-center gap-3 text-xs text-[#8AA08A]">
                {form.origin && <span>{form.origin}</span>}
                {form.element && <span className="px-2 py-0.5 bg-[#F2F7F3] rounded text-[#D4AF37]">{form.element}</span>}
                {form.extraction_method && <span>{form.extraction_method}</span>}
              </div>
            )}

            {/* 相册 */}
            {galleryUrls.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {galleryUrls.slice(0, 6).map((url, i) => (
                  <img loading="lazy" decoding="async" key={i} src={url} alt="" className="rounded-xl w-full aspect-square object-cover bg-[#F2F7F3]" />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 跳转到前台 */}
        <div className="px-6 py-3 bg-[#F2F7F3] border-t border-[#E0ECE0] rounded-b-3xl flex items-center justify-between">
          <p className="text-xs text-[#9AAA9A]">👆 前台展示效果预览</p>
          <a
            href={`https://unioaroma.com/#${btoa(JSON.stringify({ v: 'product', p: { productId } }))}`}
            target="_new"
            rel="noopener noreferrer"
            onClick={onClose}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#4A7C59] text-white text-xs font-medium hover:bg-[#3D6B4D] transition-colors"
          >
            <ExternalLink size={12} />
            打开前台产品
          </a>
        </div>
      </div>
    </div>
  );
}


// ============================================
// 产地选择器（纯文字选择，不再写 country_id）
// ============================================

function OriginSelector({ countries, currentOrigin, onSelectOrigin, onClear }: {
  countries: Country[]; currentOrigin?: string;
  onSelectOrigin: (name: string) => void; onClear: () => void;
}) {
  // 搜索过滤
  const [searchTerm, setSearchTerm] = useState('');

  const filteredCountries = useMemo(() => {
    if (!searchTerm.trim()) return countries;
    const term = searchTerm.trim().toLowerCase();
    return countries.filter(c =>
      c.name_cn.toLowerCase().includes(term) ||
      (c.sub_region && c.sub_region.toLowerCase().includes(term)) ||
      (c.region && c.region.toLowerCase().includes(term)) ||
      (c.name_en && c.name_en.toLowerCase().includes(term))
    );
  }, [countries, searchTerm]);

  // 按地区分组
  const groupedCountries = useMemo(() => {
    const groups: Record<string, typeof countries> = {};
    filteredCountries.forEach(c => {
      const region = c.region || '其他';
      if (!groups[region]) groups[region] = [];
      groups[region].push(c);
    });
    return groups;
  }, [filteredCountries]);

  return (
    <div className="space-y-2">
      <label className="text-xs font-medium text-[#5C725C] flex items-center gap-1"><Globe size={11} /> 产地</label>
      <p className="text-[10px] text-[#9AAA9A]">从国家库中选择产地（支持全球国家 + 中国省份），选中后自动填入产地文字</p>

      {/* 当前已选产地 */}
      {currentOrigin && (
        <div className="flex items-center justify-between px-3 py-2 bg-[#4A7C59]/10 border border-[#4A7C59]/20 rounded-lg">
          <span className="text-sm text-[#1A2E1A] font-medium">{currentOrigin}</span>
          <button type="button" onClick={onClear}
            className="text-[#9AAA9A] hover:text-red-400 transition-colors"><X size={14} /></button>
        </div>
      )}

      {/* 常用产地快速选择 */}
      {!currentOrigin && (
        <div className="bg-[#F8FAF8]/80 rounded-xl p-3 border border-[#E0ECE0]">
          <div className="text-[10px] text-[#9AAA9A] mb-2 uppercase tracking-wider flex items-center gap-1"><Zap size={9} /> 常用产地（点击快速填入）</div>
          <div className="flex flex-wrap gap-1.5">
            {COMMON_ORIGINS.map(origin => {
              const isInDB = countries.some(c => c.name_cn === origin);
              return (
                <button key={origin} type="button"
                  onClick={() => onSelectOrigin(origin)}
                  title={isInDB ? origin : `${origin}（国家库中暂无此条目）`}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                    isInDB
                      ? 'bg-[#F2F7F3] text-[#3D5C3D] hover:bg-[#4A7C59] hover:text-white border border-transparent'
                      : 'bg-[#F2F7F3] text-[#9AAA9A] hover:bg-[#E0ECE0] border border-dashed border-[#C8DDD0]'
                  }`}>
                  {origin}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 完整国家库下拉（带搜索 + 地区分组） */}
      <div className="space-y-1.5">
        <div className="relative">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9AAA9A]" />
          <input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
            placeholder={`搜索国家/省份...（共 ${countries.length} 个）`}
            className="w-full pl-8 pr-3 py-2 bg-[#F8FAF8] border border-[#D5E2D5] rounded-lg text-sm text-[#1A2E1A] placeholder:text-[#9AAA9A] focus:border-[#4A7C59]/50 outline-none" />
          {searchTerm && (
            <button onClick={() => setSearchTerm('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-[#9AAA9A] hover:text-[#6B856B]">
              <X size={12} />
            </button>
          )}
        </div>

        <select
          onChange={e => { if (e.target.value) { onSelectOrigin(e.target.value); setSearchTerm(''); } }}
          defaultValue=""
          className="w-full bg-[#F8FAF8] border border-[#D5E2D5] rounded-lg px-3 py-2.5 text-sm text-[#1A2E1A] focus:border-[#4A7C59]/50 outline-none appearance-auto">
          <option value="">— 从全部国家/省份中选择 —</option>
          {Object.entries(groupedCountries).map(([region, items]) => (
            <optgroup key={region} label={region}>
              {items.map(c => (
                <option key={c.id} value={c.name_cn}>
                  {c.name_cn}{c.sub_region ? ` / ${c.sub_region}` : ''}
                </option>
              ))}
            </optgroup>
          ))}
        </select>

        {searchTerm && filteredCountries.length === 0 && (
          <p className="text-[10px] text-[#A8BAA8] text-center py-1">无匹配 "{searchTerm}"，可直接输入产地文字</p>
        )}
      </div>
    </div>
  );
}
// ============================================
// UI 组件
// ============================================

function CollapsibleSection({ icon, title, children, defaultOpen = false }: {
  icon: React.ReactNode; title: string; children: React.ReactNode; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <fieldset className="space-y-4">
      <legend className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wider pb-2 border-b border-[#E0ECE0] w-full cursor-pointer select-none transition-colors ${open ? 'text-[#7A967A]' : 'text-[#7A967A] hover:text-[#8AA08A]'}`}
        onClick={() => setOpen(!open)}>
        {icon}{title}<ChevronRight size={11} className={`transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
      </legend>
      {open && <div>{children}</div>}
    </fieldset>
  );
}

function Field({ label, value, onChange, children, type = 'text', placeholder, required, autoFocus }: {
  label: string; value: string; onChange: (v: string) => void; children?: React.ReactNode;
  type?: string; placeholder?: string; required?: boolean; autoFocus?: boolean;
}) {
  return (
    <div className="relative">
      <label className="block text-[11px] font-medium text-[#6B856B] mb-1.5">{label}{required && <span className="text-[#4A7C59] ml-0.5">*</span>}</label>
      {children || (
        <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} autoFocus={autoFocus}
          className="relative w-full px-3 py-2.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded-lg text-sm text-[#1A2E1A] placeholder:text-[#9AAA9A] focus:border-[#4A7C59]/50 focus:ring-1 focus:ring-[#4A7C59]/20 outline-none transition-all" />
      )}
    </div>
  );
}

function TextArea({ label, value, onChange, rows = 3, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; rows?: number; placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-[11px] font-medium text-[#6B856B] mb-1.5">{label}</label>
      <textarea value={value} onChange={e => onChange(e.target.value)} rows={rows} placeholder={placeholder}
        className="w-full px-3 py-2.5 bg-[#F8FAF8] border border-[#D5E2D5] rounded-lg text-sm text-[#1A2E1A] placeholder:text-[#9AAA9A] focus:border-[#4A7C59]/50 outline-none resize-y transition-all" />
    </div>
  );
}

function SpinIcon() {
  return <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.924 3 8.11l2.111-1.819z"/></svg>;
}

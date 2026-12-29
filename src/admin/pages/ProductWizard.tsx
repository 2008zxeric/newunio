// 引导式上架向导（UX-5）：基本信息 → 规格价格 → 图片 → 库存 → 上架自检。
// 新建默认草稿；克隆预填（名称/编码高亮待改，库存不复制）；
// 本地草稿自动保存断点续填；自检阻断不清零不能确认上架。
// 专家编辑页保留，向导右上可切换（回列表行内编辑）。
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Check, AlertTriangle, XCircle, Save, Rocket,
  Copy, Sparkles, RotateCcw, Trash2,
} from 'lucide-react';
import { productService, seriesService } from '../../lib/dataService';
import type { Product, Series } from '../../lib/database.types';
import { useAuth, writeAuditLog } from '../../lib/auth';
import { useToast } from '../components/Toast';
import { useConfirm } from '../components/ConfirmDialog';
import ImageUploadField from '../components/ImageUploadField';
import { checkProduct, ML_PRICE_FIELDS } from '../lib/productChecklist';
import { PRICE_FIELD_LABELS } from '../lib/productAttention';

const STEPS = ['基本信息', '规格价格', '图片', '库存', '上架自检'] as const;

// 子分类选项（与存量 category 口径一致，含元系列英文键兼容）
const CATEGORY_OPTIONS: { seriesCode: string; seriesName: string; value: string; label: string }[] = [
  { seriesCode: 'yuan', seriesName: '元', value: 'jin', label: '元 · 金' },
  { seriesCode: 'yuan', seriesName: '元', value: 'mu', label: '元 · 木' },
  { seriesCode: 'yuan', seriesName: '元', value: 'shui', label: '元 · 水' },
  { seriesCode: 'yuan', seriesName: '元', value: 'huo', label: '元 · 火' },
  { seriesCode: 'yuan', seriesName: '元', value: 'tu', label: '元 · 土' },
  { seriesCode: 'he', seriesName: '和', value: 'body', label: '和 · 身体' },
  { seriesCode: 'he', seriesName: '和', value: 'mind', label: '和 · 心智' },
  { seriesCode: 'he', seriesName: '和', value: 'soul', label: '和 · 灵魂' },
  { seriesCode: 'sheng', seriesName: '生', value: 'clear', label: '生 · 清净' },
  { seriesCode: 'sheng', seriesName: '生', value: 'nourish', label: '生 · 润养' },
  { seriesCode: 'sheng', seriesName: '生', value: 'soothe', label: '生 · 舒缓' },
  { seriesCode: 'jing', seriesName: '香', value: 'aesthetic', label: '香 · 芳香美学' },
  { seriesCode: 'jing', seriesName: '香', value: 'meditation', label: '香 · 凝思之物' },
];

interface WizardForm {
  name_cn: string; display_name: string; name_en: string; scientific_name: string;
  category: string; origin: string; extraction_method: string; short_desc: string;
  code: string;
  price_5ml: string; price_10ml: string; price_15ml: string; price_30ml: string;
  price_50ml: string; price_100ml: string; price_piece: string;
  image_url: string; gallery_urls: string; benefits: string;
  stock_quantity: string; remaining_ml: string;
}

const emptyWizardForm = (): WizardForm => ({
  name_cn: '', display_name: '', name_en: '', scientific_name: '',
  category: '', origin: '', extraction_method: '', short_desc: '', code: '',
  price_5ml: '', price_10ml: '', price_15ml: '', price_30ml: '', price_50ml: '', price_100ml: '', price_piece: '',
  image_url: '', gallery_urls: '', benefits: '',
  stock_quantity: '0', remaining_ml: '0',
});

const inputCls = 'w-full px-3 py-2.5 rounded-control border border-line bg-paper text-inktext text-sm outline-none focus:border-gold transition-colors';
const labelCls = 'block text-xs font-semibold text-muted mb-1.5';

export default function ProductWizard() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { success, error, warning, info } = useToast();
  const confirmDialog = useConfirm();

  const cloneId = searchParams.get('clone');
  const editId = searchParams.get('id');
  const slot = editId ? `id:${editId}` : cloneId ? `clone:${cloneId}` : 'new';
  const draftKey = `unio-wizard-draft:${slot}`;

  const [step, setStep] = useState(1);
  const [form, setForm] = useState<WizardForm>(emptyWizardForm());
  const [products, setProducts] = useState<Product[]>([]);
  const [series, setSeries] = useState<Series[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(editId);
  const [draftRestored, setDraftRestored] = useState(false);
  const [dirty, setDirty] = useState(false);
  const loadedRef = useRef(false);

  const set = (patch: Partial<WizardForm>) => {
    setForm(prev => ({ ...prev, ...patch }));
    setDirty(true);
  };

  // ---- 初始化：拉商品（中位数/查重/克隆源）+ 系列，克隆/编辑预填，本地草稿恢复 ----
  useEffect(() => {
    (async () => {
      try {
        const [all, seriesList] = await Promise.all([
          productService.getAll(),
          seriesService.getAll().catch(() => [] as Series[]),
        ]);
        setProducts(all);
        setSeries(seriesList);

        let initial = emptyWizardForm();
        const sourceId = editId || cloneId;
        if (sourceId) {
          const full = (await productService.getById(sourceId).catch(() => null))
            || all.find(p => p.id === sourceId);
          if (full) {
            const existing = new Set(all.map(p => p.code).filter(Boolean));
            let code = full.code || '';
            if (cloneId && code) {
              code = `${code}-COPY`;
              let i = 2;
              while (existing.has(code)) code = `${full.code}-COPY${i++}`;
            }
            initial = {
              name_cn: cloneId ? `${full.name_cn}（副本）` : (full.name_cn || ''),
              display_name: cloneId
                ? (full.display_name ? `${full.display_name}（副本）` : `${full.name_cn}（副本）`)
                : (full.display_name || full.name_cn || ''),
              name_en: full.name_en || '',
              scientific_name: full.scientific_name || '',
              category: full.category || '',
              origin: full.origin || '',
              extraction_method: full.extraction_method || '',
              short_desc: full.short_desc || '',
              code,
              price_5ml: String(full.price_5ml ?? ''), price_10ml: String(full.price_10ml ?? ''),
              price_15ml: String(full.price_15ml ?? ''), price_30ml: String(full.price_30ml ?? ''),
              price_50ml: String(full.price_50ml ?? ''), price_100ml: String(full.price_100ml ?? ''),
              price_piece: String(full.price_piece ?? ''),
              image_url: full.image_url || '',
              gallery_urls: Array.isArray(full.gallery_urls) ? full.gallery_urls.join('\n') : '',
              benefits: Array.isArray(full.benefits) ? full.benefits.join(', ') : '',
              // 克隆不复制库存；编辑保留现值
              stock_quantity: cloneId ? '0' : String(full.stock_quantity ?? 0),
              remaining_ml: cloneId ? '0' : String(full.remaining_ml ?? 0),
            };
          }
        }

        // 本地草稿断点续填：有未提交草稿时优先恢复并提示
        try {
          const raw = localStorage.getItem(draftKey);
          if (raw) {
            const saved = JSON.parse(raw) as { form: WizardForm; step: number; savedAt: number };
            if (saved?.form && Date.now() - saved.savedAt < 7 * 24 * 3600 * 1000) {
              initial = { ...initial, ...saved.form };
              setStep(Math.min(5, Math.max(1, saved.step || 1)));
              setDraftRestored(true);
            }
          }
        } catch { /* 草稿损坏忽略 */ }

        setForm(initial);
      } catch {
        error('加载商品数据失败，请刷新重试');
      } finally {
        setLoading(false);
        loadedRef.current = true;
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- 草稿自动保存（编辑后 800ms 落本地，含当前步）----
  useEffect(() => {
    if (!loadedRef.current || !dirty) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ form, step, savedAt: Date.now() }));
      } catch { /* 存储满忽略 */ }
    }, 800);
    return () => clearTimeout(t);
  }, [form, step, dirty, draftKey]);

  const draftProduct = useMemo(() => ({
    name_cn: form.name_cn, display_name: form.display_name, name_en: form.name_en,
    scientific_name: form.scientific_name, category: form.category as Product['category'],
    origin: form.origin, short_desc: form.short_desc, code: form.code,
    price_5ml: parseFloat(form.price_5ml) || undefined,
    price_10ml: parseFloat(form.price_10ml) || undefined,
    price_15ml: parseFloat(form.price_15ml) || undefined,
    price_30ml: parseFloat(form.price_30ml) || undefined,
    price_50ml: parseFloat(form.price_50ml) || undefined,
    price_100ml: parseFloat(form.price_100ml) || undefined,
    price_piece: parseFloat(form.price_piece) || undefined,
    image_url: form.image_url,
    gallery_urls: form.gallery_urls.split('\n').map(s => s.trim()).filter(Boolean),
    benefits: form.benefits.split(/[,，]/).map(s => s.trim()).filter(Boolean),
    stock_quantity: parseFloat(form.stock_quantity) || 0,
    remaining_ml: parseFloat(form.remaining_ml) || 0,
  }), [form]);

  const checklist = useMemo(
    () => checkProduct(draftProduct, products, savedId),
    [draftProduct, products, savedId],
  );

  const catInfo = CATEGORY_OPTIONS.find(c => c.value === form.category);
  const isJing = catInfo?.seriesCode === 'jing';

  const buildRecord = (isActive: boolean): Partial<Product> => {
    const targetSeries = catInfo
      ? series.find(s => s.code === catInfo.seriesCode || s.code.startsWith(catInfo.seriesCode))
      : null;
    return {
      code: form.code.trim() || null,
      name_cn: form.name_cn.trim(),
      display_name: form.display_name.trim() || null,
      name_en: form.name_en.trim() || null,
      scientific_name: form.scientific_name.trim() || null,
      category: (form.category || null) as Product['category'],
      series_id: targetSeries?.id || null,
      group_name: catInfo ? `${catInfo.seriesName}·${catInfo.label.split('· ')[1] || ''}` : null,
      origin: form.origin.trim() || null,
      extraction_method: form.extraction_method.trim() || null,
      short_desc: form.short_desc.trim() || null,
      price_5ml: parseFloat(form.price_5ml) || null,
      price_10ml: parseFloat(form.price_10ml) || null,
      price_15ml: parseFloat(form.price_15ml) || null,
      price_30ml: parseFloat(form.price_30ml) || null,
      price_50ml: parseFloat(form.price_50ml) || null,
      price_100ml: parseFloat(form.price_100ml) || null,
      price_piece: parseFloat(form.price_piece) || null,
      image_url: form.image_url.trim() || null,
      gallery_urls: form.gallery_urls.split('\n').map(s => s.trim()).filter(Boolean),
      benefits: form.benefits.split(/[,，]/).map(s => s.trim()).filter(Boolean),
      stock_quantity: parseFloat(form.stock_quantity) || 0,
      remaining_ml: parseFloat(form.remaining_ml) || 0,
      is_active: isActive,
    } as Partial<Product>;
  };

  const persist = async (isActive: boolean) => {
    if (!form.name_cn.trim()) { warning('先填中文名才能存草稿'); setStep(1); return; }
    if (isActive && checklist.blocking.length > 0) {
      warning(`还有 ${checklist.blocking.length} 项阻断未清零，不能上架`);
      setStep(5);
      return;
    }
    try {
      setSaving(true);
      const record = buildRecord(isActive);
      let id = savedId;
      if (id) {
        await productService.update(id, record);
      } else {
        const created = await productService.create(record);
        id = created.id;
        setSavedId(id);
      }
      if (user) await writeAuditLog(user.id, isActive ? 'wizard_publish' : 'wizard_draft', 'product', id, {
        code: form.code || null, product_name: form.name_cn, clone_from: cloneId || null,
        warnings: checklist.warnings.map(w => w.code),
      });
      try { localStorage.removeItem(draftKey); } catch { /* ignore */ }
      setDirty(false);
      setDraftRestored(false);
      if (isActive) {
        success(`已上架「${form.name_cn}」，前台可见`);
        navigate('/admin/products');
      } else {
        success(`已存草稿「${form.name_cn}」，未上架，可继续编辑`);
        info('草稿在商品列表「已下架」中，补齐自检后可上架');
      }
    } catch (err: any) {
      console.error('向导保存失败:', err);
      const msg = String(err?.message || '');
      error(/duplicate|unique/i.test(msg)
        ? '保存失败：编码与已有商品重复，换一个编码再试'
        : /permission|row-level|jwt/i.test(msg)
          ? '保存失败：当前账号没有写权限，请确认以管理员登录后重试'
          : '保存失败：改动未保存（本地草稿还在），请重试');
    } finally {
      setSaving(false);
    }
  };

  const discardDraft = async () => {
    if (!(await confirmDialog({
      title: '放弃本地草稿？',
      description: '只清本地未提交的填写内容，不影响已存入数据库的商品。',
      confirmLabel: '放弃草稿', tone: 'danger',
    }))) return;
    try { localStorage.removeItem(draftKey); } catch { /* ignore */ }
    navigate('/admin/products');
  };

  // 倍率建议价：以已填的最小 ml 规格为锚，按容量倍率打 9 折/档建议填充空规格
  const suggestPrices = () => {
    const anchor = ML_PRICE_FIELDS.find(({ field }) => parseFloat(form[field]) > 0);
    if (!anchor) { warning('先填一个规格价，再按倍率建议其余规格'); return; }
    const anchorPrice = parseFloat(form[anchor.field]);
    const patch: Partial<WizardForm> = {};
    for (const { field, ml } of ML_PRICE_FIELDS) {
      if (parseFloat(form[field]) > 0) continue;
      const ratio = ml / anchor.ml;
      const discount = ratio > 1 ? Math.pow(0.92, Math.log2(ratio)) : 1;
      patch[field] = String(Math.round(anchorPrice * ratio * discount));
    }
    if (Object.keys(patch).length === 0) { info('所有规格都已填价，无需建议'); return; }
    set(patch);
    info('已按倍率建议填充空规格，请逐行确认再上架');
  };

  const title = editId ? '引导修正上架' : cloneId ? '克隆上架' : '新建商品 · 引导上架';

  if (loading) {
    return <div className="py-16 text-center text-sm text-muted">正在加载向导…</div>;
  }

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      {/* 头部 */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => navigate('/admin/products')}
          className="flex items-center gap-1.5 text-sm text-muted hover:text-ink transition-colors"
          aria-label="返回商品列表"
        >
          <ArrowLeft size={16} /> 商品列表
        </button>
        <h2 className="text-xl font-bold text-ink flex items-center gap-2">
          {cloneId ? <Copy size={20} className="text-gold" /> : <Sparkles size={20} className="text-gold" />}
          {title}
        </h2>
        <span className="text-xs px-2 py-1 rounded-full bg-ink/5 text-muted">
          {savedId && !cloneId ? '编辑已有商品' : '新建默认草稿，不会自动上架'}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={discardDraft}
            className="flex items-center gap-1 text-xs text-muted hover:text-bad transition-colors px-2 py-1.5"
          >
            <Trash2 size={13} /> 放弃草稿
          </button>
          <button
            onClick={() => persist(false)}
            disabled={saving}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-control border border-line bg-paper text-sm text-ink hover:border-gold transition-colors disabled:opacity-50"
          >
            <Save size={15} /> 存草稿
          </button>
        </div>
      </div>

      {draftRestored && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-card bg-warn/10 border border-warn/25 text-sm text-inktext">
          <RotateCcw size={15} className="text-warn shrink-0" />
          已恢复上次未提交的本地草稿（断点续填），确认无误后存草稿或上架。
        </div>
      )}
      {cloneId && (
        <div className="px-3.5 py-2.5 rounded-card bg-gold/10 border border-gold/25 text-sm text-inktext">
          克隆预填：名称与编码已加副本标记（金框处请改），库存不复制。补齐自检后确认上架。
        </div>
      )}

      {/* 步骤条 */}
      <ol className="flex items-center gap-1 sm:gap-2" aria-label="上架步骤">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const stepBlocking = checklist.blocking.filter(b => b.step === n).length;
          return (
            <li key={label} className="flex-1 min-w-0">
              <button
                onClick={() => setStep(n)}
                aria-current={step === n ? 'step' : undefined}
                aria-label={`第 ${n} 步 ${label}${stepBlocking > 0 ? `，${stepBlocking} 项阻断待处理` : ''}`}
                className={`w-full flex items-center justify-center gap-1.5 px-1 py-2.5 rounded-control text-xs sm:text-sm font-medium transition-colors ${
                  step === n
                    ? 'bg-ink text-cream'
                    : stepBlocking > 0
                      ? 'bg-bad/10 text-bad hover:bg-bad/15'
                      : 'bg-paper border border-line text-muted hover:text-ink'
                }`}
              >
                <span className="relative shrink-0">
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] ${
                    step === n ? 'bg-gold text-ink' : stepBlocking > 0 ? 'bg-bad/15 text-bad' : 'bg-ink/10'
                  }`}>
                    {n}
                  </span>
                  {stepBlocking > 0 && (
                    <span aria-hidden="true" className="absolute -top-1.5 -right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-bad text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-paper">
                      {stepBlocking}
                    </span>
                  )}
                </span>
                <span className="truncate hidden sm:inline">{label}</span>
                <span className="truncate sm:hidden">{label.slice(0, 2)}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="grid lg:grid-cols-[1fr_300px] gap-4 items-start">
        {/* 主区 */}
        <section className="bg-paper border border-line rounded-card p-4 sm:p-6 shadow-card min-w-0">
          {step === 1 && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div className={cloneId ? 'ring-2 ring-gold/60 rounded-control p-2 -m-2' : ''}>
                <label className={labelCls} htmlFor="wz-name-cn">中文名 *</label>
                <input id="wz-name-cn" className={inputCls} value={form.name_cn}
                  onChange={e => set({ name_cn: e.target.value, display_name: form.display_name || e.target.value })}
                  placeholder="如：极境茶树" />
              </div>
              <div>
                <label className={labelCls} htmlFor="wz-display">前台展示名 *</label>
                <input id="wz-display" className={inputCls} value={form.display_name}
                  onChange={e => set({ display_name: e.target.value })} placeholder="默认同中文名，可改" />
              </div>
              <div>
                <label className={labelCls} htmlFor="wz-name-en">英文名 *</label>
                <input id="wz-name-en" className={inputCls} value={form.name_en}
                  onChange={e => set({ name_en: e.target.value })} placeholder="如：Tea Tree" />
              </div>
              <div>
                <label className={labelCls} htmlFor="wz-sci">拉丁学名</label>
                <input id="wz-sci" className={inputCls} value={form.scientific_name}
                  onChange={e => set({ scientific_name: e.target.value })} placeholder="如：Melaleuca alternifolia" />
              </div>
              <div>
                <label className={labelCls} htmlFor="wz-cat">系列 / 子分类 *</label>
                <select id="wz-cat" className={inputCls} value={form.category}
                  onChange={e => set({ category: e.target.value })}>
                  <option value="">请选择</option>
                  {CATEGORY_OPTIONS.map(c => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                  {form.category && !CATEGORY_OPTIONS.some(c => c.value === form.category) && (
                    <option value={form.category}>{form.category}（存量分类）</option>
                  )}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="wz-origin">产地</label>
                <input id="wz-origin" className={inputCls} value={form.origin}
                  onChange={e => set({ origin: e.target.value })} placeholder="如：澳大利亚" />
              </div>
              <div>
                <label className={labelCls} htmlFor="wz-extract">萃取方式</label>
                <input id="wz-extract" className={inputCls} value={form.extraction_method}
                  onChange={e => set({ extraction_method: e.target.value })} placeholder="如：蒸馏" />
              </div>
              <div>
                <label className={labelCls} htmlFor="wz-short">短描述</label>
                <input id="wz-short" className={inputCls} value={form.short_desc}
                  onChange={e => set({ short_desc: e.target.value })} placeholder="卡片卖点一句话" />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className={cloneId ? 'ring-2 ring-gold/60 rounded-control p-2 -m-2 max-w-xs' : 'max-w-xs'}>
                <label className={labelCls} htmlFor="wz-code">商品编码 *（实时查重）</label>
                <input id="wz-code" className={inputCls} value={form.code}
                  onChange={e => set({ code: e.target.value.trim() })} placeholder="如：Y-J-003" />
                {form.code && products.some(p => p.code === form.code && p.id !== savedId) && (
                  <p className="text-xs text-bad mt-1">该编码已被占用</p>
                )}
              </div>
              {isJing ? (
                <div className="max-w-xs">
                  <label className={labelCls} htmlFor="wz-piece">单件价 ¥ *</label>
                  <input id="wz-piece" type="number" min="0" inputMode="decimal" className={inputCls}
                    value={form.price_piece} onChange={e => set({ price_piece: e.target.value })} />
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <p className="text-xs text-muted">
                      {checklist.seriesMedianPerMl
                        ? `同系列每 ml 中位数 ¥${checklist.seriesMedianPerMl.toFixed(1)}（样本 ${checklist.medianSampleSize}），偏离 >60% 黄标、>75% 阻断`
                        : '同系列样本不足，暂不做每 ml 偏离判定'}
                    </p>
                    <button onClick={suggestPrices}
                      className="text-xs px-2.5 py-1.5 rounded-control border border-line hover:border-gold text-ink transition-colors">
                      按倍率建议空规格
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {ML_PRICE_FIELDS.map(({ field, ml }) => {
                      const price = parseFloat(form[field]) || 0;
                      const perMl = price > 0 ? price / ml : 0;
                      const med = checklist.seriesMedianPerMl;
                      const dev = med && perMl > 0 ? Math.abs(perMl - med) / med : 0;
                      return (
                        <div key={field}>
                          <label className={labelCls} htmlFor={`wz-${field}`}>{PRICE_FIELD_LABELS[field]} 价 ¥</label>
                          <input id={`wz-${field}`} type="number" min="0" inputMode="decimal"
                            className={`${inputCls} ${dev > 0.75 ? 'border-bad' : dev > 0.6 ? 'border-warn' : ''}`}
                            value={form[field]} onChange={e => set({ [field]: e.target.value } as Partial<WizardForm>)} />
                          {perMl > 0 && (
                            <p className={`text-[11px] mt-1 ${dev > 0.75 ? 'text-bad' : dev > 0.6 ? 'text-warn' : 'text-muted'}`}>
                              ¥{perMl.toFixed(1)}/ml{med ? ` · 偏离 ${Math.round(dev * 100)}%` : ''}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <ImageUploadField
                label="主图 *"
                value={form.image_url}
                onChange={v => set({ image_url: v })}
                showGallery
                galleryValue={form.gallery_urls}
                onGalleryChange={v => set({ gallery_urls: v })}
                uploadPrefix="products"
              />
              <div>
                <label className={labelCls} htmlFor="wz-benefits">功效标签（逗号分隔，避开医疗宣称词）</label>
                <input id="wz-benefits" className={inputCls} value={form.benefits}
                  onChange={e => set({ benefits: e.target.value })} placeholder="如：清新, 提神, 净化空气" />
              </div>
              <p className="text-xs text-muted">COA / MSDS / 闪点 / 过敏原字段待合规批次建字段后接入自检，现为待建灰态，不假装已验。</p>
            </div>
          )}

          {step === 4 && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls} htmlFor="wz-stock">件数库存</label>
                <input id="wz-stock" type="number" min="0" inputMode="numeric" className={inputCls}
                  value={form.stock_quantity} onChange={e => set({ stock_quantity: e.target.value })} />
              </div>
              <div>
                <label className={labelCls} htmlFor="wz-remaining">剩余库存 ml</label>
                <input id="wz-remaining" type="number" min="0" inputMode="decimal" className={inputCls}
                  value={form.remaining_ml} onChange={e => set({ remaining_ml: e.target.value })} />
              </div>
              <p className="sm:col-span-2 text-xs text-muted">
                件数与 ml 任一有货即视为可售。库存为 0 也可上架（自检警告），但顾客下单后可能无货可发。批次/效期字段待批次体系落地后在此步补。
              </p>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-5">
              {/* 前台卡片预览（近似） */}
              <div className="max-w-[240px] rounded-card border border-line overflow-hidden bg-cream">
                {form.image_url
                  ? <img src={form.image_url} alt={form.display_name || form.name_cn} className="w-full aspect-square object-cover" loading="lazy" />
                  : <div className="w-full aspect-square flex items-center justify-center text-muted text-sm bg-ink/5">缺主图</div>}
                <div className="p-3">
                  <p className="font-semibold text-ink truncate">{form.display_name || form.name_cn || '未命名'}</p>
                  <p className="text-xs text-muted truncate">{form.name_en || '—'} · {form.code || '无编码'}</p>
                  <p className="text-sm text-gold font-bold mt-1">
                    {(() => {
                      const priced = ML_PRICE_FIELDS.find(({ field }) => parseFloat(form[field]) > 0);
                      if (parseFloat(form.price_piece) > 0) return `¥${form.price_piece} / 件`;
                      return priced ? `¥${form[priced.field]} / ${PRICE_FIELD_LABELS[priced.field]}` : '缺价';
                    })()}
                  </p>
                </div>
              </div>
              <div className="text-sm space-y-1.5">
                <p className={checklist.blocking.length ? 'text-bad font-semibold' : 'text-ok font-semibold'}>
                  {checklist.blocking.length
                    ? `还有 ${checklist.blocking.length} 项阻断，清零后才能上架`
                    : '自检通过，可以确认上架'}
                </p>
                {checklist.warnings.length > 0 && (
                  <p className="text-warn">另有 {checklist.warnings.length} 项警告，可上架但建议补齐（见右侧清单）</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => persist(true)}
                  disabled={saving || checklist.blocking.length > 0}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-control bg-ink text-cream font-semibold text-sm hover:bg-ink-soft transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Rocket size={16} /> 确认上架
                </button>
                <button
                  onClick={() => persist(false)}
                  disabled={saving}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-control border border-line bg-paper text-sm text-ink hover:border-gold transition-colors disabled:opacity-50"
                >
                  <Save size={15} /> 先存草稿
                </button>
              </div>
            </div>
          )}

          {/* 上/下一步 */}
          <div className="flex items-center justify-between mt-6 pt-4 border-t border-line">
            <button
              onClick={() => setStep(s => Math.max(1, s - 1))}
              disabled={step === 1}
              className="flex items-center gap-1 text-sm text-muted hover:text-ink transition-colors disabled:opacity-30 px-2 py-1.5"
            >
              <ArrowLeft size={15} /> 上一步
            </button>
            <span className="text-xs text-muted">第 {step} / 5 步 · 草稿自动保存到本地</span>
            <button
              onClick={() => setStep(s => Math.min(5, s + 1))}
              disabled={step === 5}
              className="flex items-center gap-1 text-sm font-medium text-ink hover:text-gold transition-colors disabled:opacity-30 px-2 py-1.5"
            >
              下一步 <ArrowRight size={15} />
            </button>
          </div>
        </section>

        {/* 自检清单侧栏 */}
        <aside className="bg-paper border border-line rounded-card p-4 shadow-card lg:sticky lg:top-20" aria-label="上架自检清单">
          <h3 className="text-sm font-bold text-ink mb-3">上架自检</h3>
          {checklist.blocking.length === 0 && checklist.warnings.length === 0 && (
            <p className="flex items-center gap-2 text-sm text-ok"><Check size={16} /> 全部通过</p>
          )}
          <ul className="space-y-2">
            {checklist.blocking.map(issue => (
              <li key={issue.code + issue.message}>
                <button onClick={() => setStep(issue.step)}
                  className="w-full text-left flex gap-2 text-[13px] leading-snug text-bad hover:underline">
                  <XCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{issue.message}</span>
                </button>
              </li>
            ))}
            {checklist.warnings.map(issue => (
              <li key={issue.code + issue.message}>
                <button onClick={() => setStep(issue.step)}
                  className="w-full text-left flex gap-2 text-[13px] leading-snug text-warn hover:underline">
                  <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                  <span>{issue.message}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted mt-4 leading-relaxed">
            红色阻断不清零不能上架；黄色警告可上架。存量已在售商品不追溯，自检只拦新建发布与重新上架。
          </p>
        </aside>
      </div>
    </div>
  );
}

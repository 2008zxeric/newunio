import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import { SERIES_META, ALL_PRODUCTS } from '../data/catalogData';
import { fetchProductsFromSupabase } from '../data/siteDataService';
import { matchProductWithPinyin, getSearchRelevanceScore } from '../utils/pinyinSearch';
import { getPrimaryUsage } from '../utils/productUsage';
import { ProductItem, SeriesKey } from '../types';
import { Search, Filter, ShieldCheck, CheckCircle2, ArrowUpDown, Star, MessageSquare, Heart, BookOpen, FlaskConical, Package, Sparkles, ChevronUp, ChevronDown, ShoppingBag } from 'lucide-react';
import { BilingualHeader } from '../utils/i18n';
import { useWishlist } from '../hooks/useWishlist';
import { useCart } from '../context/CartContext';
import { getStock } from '../data/commerce';
import { useStockVersion } from '../data/stockConfig';
import { useLang, t } from '../lib/useLang';
import { useCurrency, formatPrice, parseCnyPrice } from '../lib/useCurrency';
import { originEn } from '../lib/originEn';
import { PRODUCT_EN_NOTES } from '../data/productEn';

interface ProductCatalogProps {
  onSelectProduct: (product: ProductItem) => void;
  /** 入口指定的初始系列筛选（如页脚按系列跳转 'yuan'|'he'|'sheng'|'jing'）；null/缺省为全部 */
  initialSeries?: string | null;
}

const toSeriesFilter = (s?: string | null): SeriesKey | 'all' =>
  s && (Object.keys(SERIES_META) as string[]).includes(s) ? (s as SeriesKey) : 'all';

/** 场景导览（场景词，非功效宣称）：按品名/简介关键词匹配，帮助访客按使用时刻找香 */
const SCENES = [
  { id: 'night', zh: '夜晚时光', en: 'Evening Wind-Down', kw: ['薰衣草','檀香','雪松','依兰','安眠','睡眠','深眠','好梦','夜'] },
  { id: 'morning', zh: '晨间清新', en: 'Morning Fresh', kw: ['柠檬','甜橙','佛手柑','葡萄柚','薄荷','橙','柑橘','清新'] },
  { id: 'focus', zh: '专注时刻', en: 'Focus Time', kw: ['迷迭香','薄荷','尤加利','桉','专注','清明','醒脑'] },
  { id: 'space', zh: '空间氛围', en: 'Space Ambience', kw: ['线香','香插','香炉','晶石','扩香','空间','乳香','檀香'] },
  { id: 'daily', zh: '日常护理', en: 'Daily Care', kw: ['纯露','玫瑰','洋甘菊','荷荷巴','基础油','滋润','保湿'] },
] as const;
type SceneId = typeof SCENES[number]['id'];
const matchesScene = (product: ProductItem, scene: SceneId) => {
  const def = SCENES.find((x) => x.id === scene);
  if (!def) return true;
  if (scene === 'space' && product.series === 'jing') return true;
  if (scene === 'daily' && product.series === 'sheng') return true;
  const hay = `${product.cn} ${product.en} ${product.shortDesc || ''} ${product.subgroup || ''}`;
  return def.kw.some((k) => hay.includes(k));
};

export const ProductCatalog: React.FC<ProductCatalogProps> = ({ onSelectProduct, initialSeries }) => {
  const [allProducts, setAllProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSeries, setSelectedSeries] = useState<SeriesKey | 'all'>(() => toSeriesFilter(initialSeries));
  const [selectedSubgroup, setSelectedSubgroup] = useState<string>('all');
  const [isFilterExpanded, setIsFilterExpanded] = useState(true);
  const lang = useLang();
  const currency = useCurrency();
  useStockVersion(); // 后台库存覆盖到达后重渲染
  const [sortBy, setSortBy] = useState<'no' | 'code' | 'cn' | 'priceAsc' | 'priceDesc'>('no');
  const [onlyWishlist, setOnlyWishlist] = useState(false);
  const [selectedScene, setSelectedScene] = useState<SceneId | 'all'>('all');
  // 分批渲染：首批 48 卡，滚动接近底部自动续载（225 卡全量 DOM 在手机上卡顿）
  const PAGE_SIZE = 48;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const { addToCart } = useCart();
  const [addedCode, setAddedCode] = useState<string | null>(null);
  const handleAddToCart = (e: React.MouseEvent, product: ProductItem) => {
    e.stopPropagation();
    addToCart({ code: product.code, cn: product.cn, en: product.en, price: product.prices[0], qty: 1, image: product.image });
    setAddedCode(product.code);
    setTimeout(() => setAddedCode((c) => (c === product.code ? null : c)), 1600);
  };

  // Load real products from Supabase
  useEffect(() => {
    let mounted = true;
    // ★ 立即渲染 catalogData 全量（秒开不空白），Supabase 数据到达后增强覆盖（数据以 DB 为准）
    setAllProducts(ALL_PRODUCTS);
    fetchProductsFromSupabase().then((products) => {
      if (mounted) {
        setAllProducts(products);
        setLoading(false);
      }
    });
    return () => { mounted = false; };
  }, []);

  // 入口系列参数变化时同步筛选（如在馆藏页内再次点击页脚系列入口）
  useEffect(() => {
    setSelectedSeries(toSeriesFilter(initialSeries));
    setSelectedSubgroup('all');
  }, [initialSeries]);

  const { wishlistCodes, toggleWishlist, isWishlisted } = useWishlist();

  // Available subgroups based on series selection
  const availableSubgroups = useMemo(() => {
    if (selectedSeries === 'all') return [];
    return SERIES_META[selectedSeries].subgroups;
  }, [selectedSeries]);

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return allProducts.filter((product) => {
      // Wishlist filter
      if (onlyWishlist && !isWishlisted(product.code)) return false;

      // Series filter
      if (selectedSeries !== 'all' && product.series !== selectedSeries) return false;

      // Subgroup filter
      if (selectedSubgroup !== 'all' && product.subgroup !== selectedSubgroup) return false;

      // Scene filter（场景导览）
      if (selectedScene !== 'all' && !matchesScene(product, selectedScene)) return false;

      // Search query with Pinyin support (e.g. "ning", "n", "nm" -> "柠檬")
      if (searchQuery.trim()) {
        return matchProductWithPinyin(product, searchQuery);
      }

      return true;
    }).sort((a, b) => {
      // 搜索时按相关度评分排序（档案编号精确匹配/代码完全匹配/名称精确匹配置顶）
      if (searchQuery.trim()) {
        const sa = getSearchRelevanceScore(a, searchQuery);
        const sb = getSearchRelevanceScore(b, searchQuery);
        if (sa !== sb) return sb - sa;
      }
      if (sortBy === 'priceAsc' || sortBy === 'priceDesc') {
        const pa = parseCnyPrice(a.prices?.[0]);
        const pb = parseCnyPrice(b.prices?.[0]);
        return sortBy === 'priceAsc' ? pa - pb : pb - pa;
      }
      if (sortBy === 'code') return a.code.localeCompare(b.code);
      if (sortBy === 'cn') return a.cn.localeCompare(b.cn, 'zh-CN');
      return a.no - b.no;
    });
  }, [selectedSeries, selectedSubgroup, selectedScene, searchQuery, sortBy, onlyWishlist, wishlistCodes, allProducts]);

  // 筛选/搜索/排序变化时回到首批
  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [selectedSeries, selectedSubgroup, selectedScene, searchQuery, sortBy, onlyWishlist]);

  const visibleProducts = filteredProducts.slice(0, visibleCount);
  const hasMore = visibleCount < filteredProducts.length;

  // 哨兵进入视口（提前 600px）自动续载下一批
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) setVisibleCount((c) => c + PAGE_SIZE);
    }, { rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, visibleCount]);

  const clearAllFilters = () => {
    setSearchQuery(''); setSelectedSeries('all'); setSelectedSubgroup('all');
    setSelectedScene('all'); setOnlyWishlist(false);
  };
  const hasActiveFilters = !!searchQuery || selectedSeries !== 'all' || selectedSubgroup !== 'all' || selectedScene !== 'all' || onlyWishlist;

  return (
    <div className="w-full max-w-7xl mx-auto py-8 px-4 space-y-6">
      
      {/* Catalog Title & Header */}
      <BilingualHeader
        categoryEn={t(lang, `完整馆藏 / ${allProducts.length} 份植物调配档案`, `COMPLETE ARCHIVE / ${allProducts.length} BOTANICAL FORMULATION RECORDS`)}
        titleZh={lang === 'en' ? 'UNIO Aroma Formulation Index' : 'UNIO 元香 调配档案索引'}
        titleEn={lang === 'bi' ? 'Aroma Formulation Directory' : ''}
        descZh={lang === 'en' ? 'Search single essential oils, synergistic blends, hydrosols and space objects — every item carries a COA & MSDS batch verification code.' : '实时检索单方精油、协同复方、植物纯露与空间器物，全部配备 COA & MSDS 实验室批次检验码。'}
        descEn={lang === 'bi' ? 'Search single essential oils, synergistic blends, hydrosols and space objects — every item carries a COA & MSDS batch verification code.' : undefined}
        extraRight={
          <div className="flex items-center gap-2 text-xs text-[#d2c4ad] bg-[#2c2a26] border border-[#d2c4ad]/30 px-4 py-2 rounded-full w-fit font-sans shadow-xs">
            <ShieldCheck className="w-4 h-4 text-[#d2c4ad]" />
            <span>{t(lang, '100% COA 批次验证档案', '100% COA batch-verified records')} <span className="font-mono text-[9px] text-[#b4aca2] uppercase ml-1">Verified</span></span>
          </div>
        }
      />

      {/* Filter & Search Bar */}
      <div className="bg-[#FFFFFF] border border-[#2D2D2A]/12 rounded-3xl p-5 md:p-6 space-y-4 shadow-sm relative overflow-hidden">
        
        {/* Top Row: Search Input & Sort Selector */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7E6A]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(lang, '搜索产品中文、拼音 (如 n / ni / ning 匹配 柠檬)、编号、产地、COA码...', 'Search by name, pinyin, code, origin, or COA...')}
              className="w-full bg-[#F9F7F2] border border-[#2D2D2A]/15 rounded-full pl-10 pr-4 py-2 text-xs text-[#2D2D2A] placeholder-[#8C7E6A]/70 focus:outline-none focus:border-[#8C7E6A] focus:ring-1 focus:ring-[#8C7E6A] transition-all font-sans shadow-inner"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-[#8C7E6A] hover:text-[#2D2D2A]"
              >
                {t(lang, '清除', 'Clear')}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <ArrowUpDown className="w-4 h-4 text-[#8C7E6A]" />
            <select
              value={sortBy}
              onChange={(e: any) => setSortBy(e.target.value)}
              className="bg-[#F9F7F2] border border-[#2D2D2A]/15 rounded-full px-3 py-2 text-xs text-[#2D2D2A] focus:outline-none focus:border-[#8C7E6A] font-sans cursor-pointer transition-all"
            >
              <option value="no">{t(lang, `按档案编号 (No.1-${allProducts.length})`, `By archive no. (1-${allProducts.length})`)}</option>
              <option value="code">{t(lang, '按分类编码', 'By code')}</option>
              <option value="cn">{t(lang, '按中文名称', 'By Chinese name')}</option>
              <option value="priceAsc">{t(lang, '价格从低到高', 'Price: low to high')} ↑</option>
              <option value="priceDesc">{t(lang, '价格从高到低', 'Price: high to low')} ↓</option>
            </select>
          </div>
        </div>

        {/* Series Filter Tabs（折叠面板：flex-wrap 自适应换行 + motion 展开动画） */}
        <button
          onClick={() => setIsFilterExpanded(!isFilterExpanded)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#F9F7F2] border border-[#2D2D2A]/15 text-xs font-serif text-[#2D2D2A] hover:border-[#8C7E6A] transition-all"
        >
          <span>{t(lang, '筛选', 'Filters')}{selectedSeries !== 'all' ? `: ${selectedSeries === 'yuan' ? t(lang, '元 · 单方', 'Yuan · Singles') : selectedSeries === 'he' ? t(lang, '合 · 复方', 'He · Blends') : selectedSeries === 'sheng' ? t(lang, '生 · 纯露', 'Sheng · Hydrosols') : selectedSeries === 'jing' ? t(lang, '香 · 空间', 'Xiang · Space') : selectedSeries}` : ''}{onlyWishlist ? ` · ${t(lang, '心愿单', 'Wishlist')}` : ''}</span>
          {isFilterExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {isFilterExpanded && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.3, ease: 'easeInOut' }}
          className="flex flex-wrap gap-2 pt-2 border-t border-[#2D2D2A]/10 overflow-hidden text-xs font-sans"
        >
          <span className="text-[#8C7E6A] text-[11px] whitespace-nowrap self-center">{t(lang, '筛选:', 'Filter:')}</span>
          
          <button
            onClick={() => {
              setOnlyWishlist(false);
              setSelectedSeries('all');
              setSelectedSubgroup('all');
            }}
            className={`px-3.5 py-2.5 min-h-[40px] rounded-full whitespace-nowrap transition-all ${
              selectedSeries === 'all' && !onlyWishlist
                ? 'bg-[#2D2D2A] text-[#F9F7F2] font-medium shadow-xs'
                : 'bg-[#F9F7F2] text-[#2D2D2A]/70 hover:bg-[#DED9D2] hover:text-[#2D2D2A]'
            }`}
          >
            {t(lang, '全部', 'All')} ({allProducts.length})
          </button>

          {/* Wishlist Filter Button */}
          {(() => {
            const wishlistCount = allProducts.filter((p) => isWishlisted(p.code)).length;
            return (
              <button
                onClick={() => setOnlyWishlist(!onlyWishlist)}
                className={`px-3.5 py-2.5 min-h-[40px] rounded-full whitespace-nowrap transition-all flex items-center gap-1.5 ${
                  onlyWishlist
                    ? 'bg-[#A85852] text-white font-medium shadow-xs'
                    : 'bg-[#F9F7F2] text-[#2D2D2A]/70 hover:bg-[#DED9D2] hover:text-[#2D2D2A]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${onlyWishlist || wishlistCount > 0 ? 'fill-current text-[#A85852]' : ''} ${onlyWishlist ? 'text-white' : ''}`} />
                <span>{t(lang, '心愿单', 'Wishlist')} ({wishlistCount})</span>
              </button>
            );
          })()}

          {(Object.keys(SERIES_META) as SeriesKey[]).map((key) => {
            const meta = SERIES_META[key];
            const isSelected = selectedSeries === key && !onlyWishlist;
            const seriesCount = allProducts.filter((p) => p.series === key).length;
            return (
              <button
                key={key}
                onClick={() => {
                  setOnlyWishlist(false);
                  setSelectedSeries(key);
                  setSelectedSubgroup('all');
                }}
                className={`px-3.5 py-2.5 min-h-[40px] rounded-full whitespace-nowrap transition-all ${
                  isSelected
                    ? 'bg-[#2D2D2A] text-[#F9F7F2] font-medium shadow-xs'
                    : 'bg-[#F9F7F2] text-[#2D2D2A]/70 hover:bg-[#DED9D2] hover:text-[#2D2D2A]'
                }`}
              >
                {lang === 'en' ? meta.enTitle : lang === 'zh' ? meta.title : `${meta.title} ${meta.enTitle}`} ({seriesCount})
              </button>
            );
          })}
        </motion.div>
        )}

        {/* Subgroup Filter Tabs (Conditional) */}
        {selectedSeries !== 'all' && availableSubgroups.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#2D2D2A]/10 text-xs font-sans">
            <span className="text-[#8C7E6A] text-[11px] whitespace-nowrap self-center">{t(lang, '子类:', 'Category:')}</span>
            {(() => {
              const currentSeriesProducts = allProducts.filter((p) => p.series === selectedSeries);
              return (
                <>
                  <button
                    onClick={() => setSelectedSubgroup('all')}
                    className={`px-3.5 py-2 min-h-[40px] rounded-full whitespace-nowrap text-xs transition-all ${
                      selectedSubgroup === 'all'
                        ? 'bg-[#8C7E6A] text-[#F9F7F2] font-medium shadow-xs'
                        : 'bg-[#F9F7F2] text-[#2D2D2A]/70 hover:bg-[#DED9D2]'
                    }`}
                  >
                    {t(lang, '全部子类', 'All categories')} ({currentSeriesProducts.length})
                  </button>
                  {availableSubgroups.map((sub, idx) => {
                    const subCount = currentSeriesProducts.filter((p) => p.subgroup === sub.label).length;
                    return (
                      <button
                        key={idx}
                        onClick={() => setSelectedSubgroup(sub.label)}
                        className={`px-3.5 py-2 min-h-[40px] rounded-full whitespace-nowrap text-xs transition-all ${
                          selectedSubgroup === sub.label
                            ? 'bg-[#8C7E6A] text-[#F9F7F2] font-medium shadow-xs'
                            : 'bg-[#F9F7F2] text-[#2D2D2A]/70 hover:bg-[#DED9D2]'
                        }`}
                      >
                        {lang === 'en' ? sub.en : lang === 'zh' ? sub.label : `${sub.label} · ${sub.en}`} ({subCount})
                      </button>
                    );
                  })}
                </>
              );
            })()}
          </div>
        )}

      </div>

      {/* Scene guide + active filter chips */}
      <div className="flex flex-wrap items-center gap-2 text-xs font-sans px-1">
        <span className="text-[#8C7E6A] text-[11px] whitespace-nowrap">{t(lang, '按时刻找香:', 'Shop by moment:')}</span>
        {SCENES.map((scene) => {
          const count = allProducts.filter((p) => matchesScene(p, scene.id)).length;
          const active = selectedScene === scene.id;
          return (
            <button key={scene.id} onClick={() => setSelectedScene(active ? 'all' : scene.id)}
              className={`px-3.5 min-h-[40px] rounded-full whitespace-nowrap transition-all ${active ? 'bg-[#1A2E1A] text-[#F6F2EB] font-medium shadow-xs' : 'bg-white border border-[#2D2D2A]/15 text-[#2D2D2A]/75 hover:border-[#D4AF37]'}`}>
              {t(lang, scene.zh, scene.en)} ({count})
            </button>
          );
        })}
        {hasActiveFilters && (
          <button onClick={clearAllFilters} className="px-3.5 min-h-[40px] rounded-full bg-[#D75437]/10 text-[#D75437] font-semibold whitespace-nowrap hover:bg-[#D75437]/20 transition-colors">
            {t(lang, '一键清空筛选 ✕', 'Clear all filters ✕')}
          </button>
        )}
      </div>

      {/* Catalog Results Count */}
      <div className="flex justify-between items-center text-xs text-[#8C7E6A] px-1 font-sans">
        <span>{t(lang, '已为您筛选出', 'Showing')} <strong className="text-[#2c2a26] font-semibold">{filteredProducts.length}</strong> {t(lang, '款经典作品', 'works')}</span>
        {searchQuery && (
          <span>{t(lang, '当前搜索:', 'Search:')} "<span className="text-[#2D2D2A] font-medium">{searchQuery}</span>"</span>
        )}
      </div>

      {/* Products Grid */}
      {filteredProducts.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
          {visibleProducts.map((product, idx) => (
            <motion.div
              key={product.no}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: Math.min(idx * 0.015, 0.2) }}
              onClick={() => onSelectProduct(product)}
              className="bg-[#FFFFFF] border border-[#2D2D2A]/12 hover:border-[#8C7E6A] rounded-2xl p-3 sm:p-4 transition-all duration-300 hover:-translate-y-1 cursor-pointer flex flex-col justify-between group shadow-xs hover:shadow-xl hover:shadow-[#8C7E6A]/10 relative"
            >
              <div>
                <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#EFEDE7] mb-2 sm:mb-3">
                  <img loading="lazy" decoding="async"
                    src={product.image} onError={(e) => { const el = e.currentTarget; if (!el.src.includes("product-placeholder")) el.src = "/product-placeholder.svg"; }}
                    alt={product.cn}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 flex items-center gap-1 bg-[#2D2D2A]/90 backdrop-blur-md px-2 py-0.5 rounded-full border border-white/20 text-[9px] sm:text-[10px] text-[#F9F7F2] font-mono shadow-xs">
                    <span>No.{product.no}</span>
                    <span className="text-[#d2c4ad] hidden xs:inline">|</span>
                    <span className="hidden xs:inline">{product.code}</span>
                  </div>

                  {/* Wishlist Heart Toggle Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWishlist(product.code);
                    }}
                    className={`absolute bottom-1.5 left-1.5 sm:bottom-2 sm:left-2 p-1.5 rounded-full backdrop-blur-md transition-all z-10 shadow-sm ${
                      isWishlisted(product.code)
                        ? 'bg-[#A85852] text-white scale-110'
                        : 'bg-[#2D2D2A]/60 text-white/80 hover:bg-[#A85852] hover:text-white'
                    }`}
                    title={isWishlisted(product.code) ? t(lang, '从心愿单移出', 'Remove from wishlist') : t(lang, '加入我的心愿单', 'Add to wishlist')}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isWishlisted(product.code) ? 'fill-current text-white' : ''}`} />
                  </button>

                  <div className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 bg-[#EFEDE7]/90 backdrop-blur-md text-[#2D2D2A] px-1.5 sm:px-2 py-0.5 rounded-full text-[8px] sm:text-[9px] font-mono border border-[#2D2D2A]/20 flex items-center gap-1 shadow-xs">
                    <CheckCircle2 className="w-2.5 h-2.5 text-[#8C7E6A]" />
                    <span className="hidden xs:inline">COA Verified</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[9px] sm:text-[10px] text-[#8C7E6A] font-semibold uppercase tracking-wider font-sans bg-[#F9F7F2] px-1.5 sm:px-2 py-0.5 rounded-full border border-[#8C7E6A]/20 truncate max-w-[70%]">
                      {lang === 'en' ? (SERIES_META[product.series as SeriesKey]?.subgroups.find((x) => x.label === product.subgroup)?.en || product.subgroup) : product.subgroup} · {lang === 'en' ? originEn(product.origin) : product.origin}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {product.series === 'he' ? (
                        <span className="text-[9px] sm:text-[10px] text-[#3A2B1D] font-semibold tracking-wider font-sans bg-[#E8DAC8] px-2 py-0.5 rounded-full border border-[#B08968]/30 flex items-center gap-1">
                          <FlaskConical className="w-2.5 h-2.5 text-[#B08968]" />
                          <span className="hidden sm:inline">{t(lang, '合 · 多国地标协同', 'He · Multi-origin synergy')}</span>
                          <span className="sm:hidden">{t(lang, '合', 'He')}</span>
                        </span>
                      ) : product.series === 'jing' ? (
                        <span className="text-[9px] sm:text-[10px] text-[#2F1D3A] font-semibold tracking-wider font-sans bg-[#EAE2EF] px-2 py-0.5 rounded-full border border-[#7B5294]/30 flex items-center gap-1">
                          <Package className="w-2.5 h-2.5 text-[#7B5294]" />
                          <span className="hidden sm:inline">{t(lang, `境 · ${product.subgroup}器物`, 'Space object')}</span>
                          <span className="sm:hidden">{t(lang, '境', 'Space')}</span>
                        </span>
                      ) : null}
                      {product.plantPart && (
                        <span className="text-[9px] text-[#1C2E20] font-mono bg-[#E8DAC8]/40 px-1.5 py-0.5 rounded-md shrink-0">
                          {product.plantPart}
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="font-serif text-sm sm:text-base text-[#2D2D2A] group-hover:text-[#8C7E6A] transition-colors font-medium pt-0.5 line-clamp-1">
                    {lang === 'en' ? product.en : product.cn}
                  </h3>

                  <p className="text-[10px] sm:text-[11px] text-[#2D2D2A]/60 font-sans italic truncate">
                    {lang === 'en' ? (product.latinName || (product.series === 'jing' ? 'Xiang · Space & Objects' : product.en)) : lang === 'zh' ? product.en : `${product.cn} · ${product.en}`}
                  </p>

                  <p className="text-xs sm:text-[13px] text-[#2D2D2A]/70 line-clamp-2 pt-0.5 font-sans font-light leading-relaxed">
                    {lang === 'en' ? (PRODUCT_EN_NOTES[product.code] || product.shortDesc) : product.shortDesc}
                  </p>
                </div>
              </div>

              <div className="pt-2 sm:pt-3 mt-2 sm:mt-3 border-t border-[#2D2D2A]/10 flex items-center justify-between gap-2 text-xs">
                <span className="text-[#2c2a26] font-mono font-bold text-xs sm:text-sm shrink-0">
                  {formatPrice(product.prices[0], currency)}
                  <span className={`block text-[8px] font-sans font-semibold ${getStock(product.code) > 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {getStock(product.code) > 0 ? t(lang, `现货 ${getStock(product.code)} 件 · 可直接下单`, `In stock (${getStock(product.code)})`) : t(lang, '暂时无货 · 可登记到货提醒', 'Waitlist open')}
                  </span>
                </span>
                <button
                  onClick={(e) => handleAddToCart(e, product)}
                  className={`flex items-center gap-1 px-3.5 min-h-[44px] rounded-full text-xs font-semibold transition-all shrink-0 ${
                    addedCode === product.code
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#D75437] text-white hover:bg-[#c4452a] hover:shadow-md hover:shadow-[#D75437]/25'
                  }`}
                  title={t(lang, '加入购物车', 'Add to Cart')}
                >
                  {addedCode === product.code ? (
                    <><CheckCircle2 className="w-3.5 h-3.5" /> {t(lang, '已加入', 'Added')}</>
                  ) : (
                    <><ShoppingBag className="w-3.5 h-3.5" /> {t(lang, '加入购物车', 'Add to Cart')}</>
                  )}
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      ) : null}
      {hasMore && (
        <div ref={sentinelRef} className="flex flex-col items-center gap-2 pt-2">
          <button
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
            className="px-6 min-h-[44px] rounded-full bg-[#2D2D2A] text-[#F9F7F2] text-xs font-sans font-medium hover:bg-[#8C7E6A] transition-colors"
          >
            {t(lang, `加载更多（已显示 ${visibleProducts.length} / ${filteredProducts.length}）`, `Load more (${visibleProducts.length} of ${filteredProducts.length} shown)`)}
          </button>
        </div>
      )}
      {filteredProducts.length === 0 ? (
        <div className="text-center py-16 bg-[#FFFFFF] border border-[#2D2D2A]/12 rounded-2xl space-y-3 shadow-xs">
          <Sparkles className="w-8 h-8 mx-auto text-[#D4AF37]" />
          <p className="text-sm text-[#2D2D2A] font-serif">{t(lang, '这一刻还没有找到合适的香', 'No scent found for this moment yet')}</p>
          <p className="text-xs text-[#8C7E6A] font-sans max-w-sm mx-auto leading-relaxed">{t(lang, '试试拼音首字母（如 ning 找柠檬），或清空筛选，回到全部馆藏慢慢逛。', 'Try pinyin initials (e.g. “ning” for lemon), or clear filters to browse the full collection.')}</p>
          <button
            onClick={clearAllFilters}
            className="px-4 min-h-[44px] rounded-full bg-[#2D2D2A] text-[#F9F7F2] text-xs font-sans font-medium hover:bg-[#8C7E6A] transition-colors"
          >
            {t(lang, '重置搜索与筛选', 'Reset search & filters')}
          </button>
        </div>
      ) : null}

    </div>
  );
};

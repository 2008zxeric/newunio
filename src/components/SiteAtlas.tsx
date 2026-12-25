import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { Globe, MapPin, Search, Sparkles, Navigation, ChevronRight, Compass, ArrowUpRight, Filter, BookOpen, Lock, Footprints , ChevronUp, ChevronDown, X, ChevronLeft, Maximize2 } from 'lucide-react';
import { Country, ProductItem } from '../types';
import { fetchCountriesFromSupabase, fetchProductsFromSupabase, COUNTRY_COORDS } from '../data/siteDataService';
import { UnioLogo } from './UnioLogo';
import { matchPinyinOrText } from '../utils/pinyinSearch';
import { LogoWatermark } from './LogoWatermark';
import { useLang, t } from '../lib/useLang';
import { ATLAS_EN } from '../data/atlasEn';
import { useCurrency, formatPrice } from '../lib/useCurrency';
import { useCart } from '../context/CartContext';
import { getStock } from '../data/commerce';
import { BrandStoryEntry } from './BrandStoryEntry';
import { originEn } from '../lib/originEn';

interface SiteAtlasProps {
  onSelectProduct?: (product: ProductItem) => void;
}

export const SiteAtlas: React.FC<SiteAtlasProps> = ({ onSelectProduct }) => {
  const lang = useLang();
  // 图谱英文覆盖层：已译地标英文模式显示英文，未译回退中文原文（分批翻译中）
  const atlasDesc = (c: any) => (lang === 'en' && ATLAS_EN[c.name_cn]?.description) || c.description;
  const atlasDiary = (c: any) => (lang === 'en' && ATLAS_EN[c.name_cn]?.diary) || c.eric_diary;
  const currency = useCurrency();
  const [countries, setCountries] = useState<Country[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'global' | 'china'>('global');
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isFilterExpanded, setIsFilterExpanded] = useState(true);
  const [selectedCountry, setSelectedCountry] = useState<Country | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [readerOpen, setReaderOpen] = useState(false);
  const { addToCart } = useCart();

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const [cData, pData] = await Promise.all([
        fetchCountriesFromSupabase(),
        fetchProductsFromSupabase(),
      ]);
      setCountries(cData);
      setProducts(pData);
      if (cData.length > 0) {
        setSelectedCountry(cData[0]);
      }
      setLoading(false);
    }
    loadData();
  }, []);

  // Separate global and china countries for dynamic counts
  const globalCountriesList = useMemo(() => {
    return countries.filter((c) => !Boolean(c.is_china_province || c.region === '中国' || c.region === '神州' || c.is_china));
  }, [countries]);

  const chinaCountriesList = useMemo(() => {
    return countries.filter((c) => Boolean(c.is_china_province || c.region === '中国' || c.region === '神州' || c.is_china));
  }, [countries]);

  // 南极洲在库中的 region 被误标为“美洲”（sub_region 为“南极”）；
  // Supabase 数据不动（红线），前端按名称识别并单独归类，避免它混入美洲筛选。
  const isAntarctica = (c: { name_cn?: string; name_en?: string; sub_region?: string }): boolean =>
    c.name_cn === '南极洲' || (c.name_en ? c.name_en.toLowerCase() === 'antarctica' : false) || c.sub_region === '南极';

  // Compute counts for regions dynamically
  const regionCounts = useMemo(() => {
    if (activeTab === 'global') {
      const counts: Record<string, number> = {
        all: globalCountriesList.length,
        '欧洲': globalCountriesList.filter((c) => c.region === '欧洲' || c.sub_region === '欧洲').length,
        '亚洲': globalCountriesList.filter((c) => c.region === '亚洲' || c.sub_region === '亚洲').length,
        '非洲': globalCountriesList.filter((c) => c.region === '非洲' || c.sub_region === '非洲').length,
        '美洲': globalCountriesList.filter((c) => !isAntarctica(c) && (['美洲', '北美洲', '南美洲'].includes(c.region) || ['美洲', '北美洲', '南美洲'].includes(c.sub_region))).length,
        '大洋洲': globalCountriesList.filter((c) => c.region === '大洋洲' || c.sub_region === '大洋洲').length,
        '南极洲': globalCountriesList.filter((c) => isAntarctica(c)).length,
      };
      return counts;
    } else {
      const counts: Record<string, number> = {
        all: chinaCountriesList.length,
        '西南': chinaCountriesList.filter((c) => c.sub_region === '西南' || ['云南', '四川', '贵州', '重庆', '西藏'].some(p => c.name_cn.includes(p) || (c.sub_region && c.sub_region.includes(p)))).length,
        '华南': chinaCountriesList.filter((c) => c.sub_region === '华南' || ['广东', '广西', '海南', '香港', '澳门'].some(p => c.name_cn.includes(p) || (c.sub_region && c.sub_region.includes(p)))).length,
        '华中': chinaCountriesList.filter((c) => c.sub_region === '华中' || ['湖北', '湖南'].some(p => c.name_cn.includes(p) || (c.sub_region && c.sub_region.includes(p)))).length,
        '西北': chinaCountriesList.filter((c) => c.sub_region === '西北' || ['新疆', '陕西', '甘肃', '青海', '宁夏'].some(p => c.name_cn.includes(p) || (c.sub_region && c.sub_region.includes(p)))).length,
        '华东': chinaCountriesList.filter((c) => c.sub_region === '华东' || ['浙江', '江苏', '上海', '安徽', '福建', '山东', '台湾'].some(p => c.name_cn.includes(p) || (c.sub_region && c.sub_region.includes(p)))).length,
        '华北': chinaCountriesList.filter((c) => c.sub_region === '华北' || ['北京', '天津', '河北', '山西', '内蒙古'].some(p => c.name_cn.includes(p) || (c.sub_region && c.sub_region.includes(p)))).length,
        '东北': chinaCountriesList.filter((c) => c.sub_region === '东北' || ['辽宁', '吉林', '黑龙江'].some(p => c.name_cn.includes(p) || (c.sub_region && c.sub_region.includes(p)))).length,
      };
      return counts;
    }
  }, [activeTab, globalCountriesList, chinaCountriesList]);

  // Filter countries based on mode (global vs china), region, and search query
  const filteredCountries = useMemo(() => {
    return countries.filter((c) => {
      const isChina = Boolean(c.is_china_province || c.region === '中国' || c.region === '神州' || c.is_china);
      if (activeTab === 'china' && !isChina) return false;
      if (activeTab === 'global' && isChina) return false;

      if (selectedRegion !== 'all') {
        if (activeTab === 'china') {
          const regionMap: Record<string, string[]> = {
            '西南': ['云南', '四川', '贵州', '重庆', '西藏'],
            '华南': ['广东', '广西', '海南', '香港', '澳门'],
            '华中': ['湖北', '湖南'],
            '西北': ['新疆', '陕西', '甘肃', '青海', '宁夏'],
            '华东': ['浙江', '江苏', '上海', '安徽', '福建', '山东', '台湾'],
            '华北': ['北京', '天津', '河北', '山西', '内蒙古'],
            '东北': ['辽宁', '吉林', '黑龙江'],
          };
          const matches = regionMap[selectedRegion];
          if (matches) {
            const isMatch = c.sub_region === selectedRegion || matches.some(p => c.name_cn.includes(p) || (c.sub_region && c.sub_region.includes(p)));
            if (!isMatch) return false;
          } else if (c.region !== selectedRegion && c.sub_region !== selectedRegion) {
            return false;
          }
        } else {
          if (selectedRegion === '美洲') {
            if (isAntarctica(c) || (!['美洲', '北美洲', '南美洲'].includes(c.region) && !['美洲', '北美洲', '南美洲'].includes(c.sub_region))) return false;
          } else if (selectedRegion === '南极洲') {
            if (!isAntarctica(c)) return false;
          } else if (c.region !== selectedRegion && c.sub_region !== selectedRegion) {
            return false;
          }
        }
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const nameMatch = matchPinyinOrText(c.name_cn, q) || (c.name_en && c.name_en.toLowerCase().includes(q));
        const descMatch = Boolean(c.description && (c.description.toLowerCase().includes(q) || matchPinyinOrText(c.description, q)));
        const regionMatch = Boolean(c.sub_region && (c.sub_region.toLowerCase().includes(q) || matchPinyinOrText(c.sub_region, q)));
        const diaryMatch = Boolean(
          (c.eric_diary && (c.eric_diary.toLowerCase().includes(q) || matchPinyinOrText(c.eric_diary, q))) ||
          (c.alice_diary && (c.alice_diary.toLowerCase().includes(q) || matchPinyinOrText(c.alice_diary, q)))
        );
        return nameMatch || descMatch || regionMatch || diaryMatch;
      }

      return true;
    });
  }, [countries, activeTab, selectedRegion, searchQuery]);

  // Keep selectedCountry updated when tab or filter changes
  useEffect(() => {
    if (filteredCountries.length > 0) {
      if (!selectedCountry || !filteredCountries.some((c) => c.id === selectedCountry.id)) {
        setSelectedCountry(filteredCountries[0]);
      }
    } else {
      setSelectedCountry(null);
    }
  }, [filteredCountries]);

  const matchesOrigin = (p: ProductItem, c: Country) =>
    Boolean(p.origin) && (p.origin.includes(c.name_cn) ||
      (c.name_en ? p.origin.toLowerCase().includes(c.name_en.toLowerCase()) : false));

  // 每处产地的代表作品数（列表徽章 + 热门置顶依据）
  const productCountByCountry = useMemo(() => {
    const m = new Map<string, number>();
    countries.forEach((c) => m.set(c.id, products.filter((p) => matchesOrigin(p, c)).length));
    return m;
  }, [countries, products]);

  // 热门产地：代表作品最多的 8 处，置顶横滑直达，免长列表下翻
  const hotCountries = useMemo(() =>
    [...filteredCountries]
      .filter((c) => (productCountByCountry.get(c.id) || 0) > 0)
      .sort((a, b) => (productCountByCountry.get(b.id) || 0) - (productCountByCountry.get(a.id) || 0))
      .slice(0, 8),
  [filteredCountries, productCountByCountry]);

  // 国家详情代表产品：单方（元）优先，其次合/生/香
  const relatedProducts = useMemo(() => {
    if (!selectedCountry) return [];
    const order: Record<string, number> = { yuan: 0, he: 1, sheng: 2, jing: 3 };
    return products.filter((p) => matchesOrigin(p, selectedCountry))
      .sort((a, b) => (order[a.series] ?? 9) - (order[b.series] ?? 9));
  }, [products, selectedCountry]);

  // 沉浸阅读：点国家卡片/详情大图打开大图+大字日记，上下切换走当前筛选列表
  const openReader = (c: Country) => { setSelectedCountry(c); setReaderOpen(true); };
  const readerIndex = selectedCountry ? filteredCountries.findIndex((c) => c.id === selectedCountry.id) : -1;
  const stepReader = (dir: 1 | -1) => {
    if (!filteredCountries.length) return;
    const next = filteredCountries[(readerIndex + dir + filteredCountries.length) % filteredCountries.length];
    if (next) setSelectedCountry(next);
  };
  useEffect(() => {
    if (!readerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setReaderOpen(false);
      if (e.key === 'ArrowRight') stepReader(1);
      if (e.key === 'ArrowLeft') stepReader(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prevOverflow; window.removeEventListener('keydown', onKey); };
  }, [readerOpen, readerIndex, filteredCountries]);

  const SERIES_LABEL: Record<string, [string, string]> = {
    yuan: ['元 · 单方', 'YUAN · Single'], he: ['合 · 复方', 'HE · Blend'],
    sheng: ['生 · 纯露', 'SHENG · Hydrosol'], jing: ['香 · 空间', 'XIANG · Space'],
  };

  // 左侧按大洲/区域分组（搜索或选定区域时自动展开）。
  // 分组口径与上方筛选按钮一致：全球北美洲/南美洲并入美洲（不再出现
  // 美洲 9 + 北美洲 2 + 南美洲 1 与筛选 12 对不上的重复组头）；
  // 中国按七区 sub_region 分组（此前全挤在「神州」一个组头下，
  // 与七区筛选口径不一致），全国级条目无分区归入「神州」。
  const groupedCountries = useMemo(() => {
    const groups = new Map<string, Country[]>();
    filteredCountries.forEach((c) => {
      let g: string;
      if (isAntarctica(c)) g = '南极洲';
      else if (activeTab === 'china') g = c.sub_region || '神州';
      else if (['美洲', '北美洲', '南美洲'].includes(c.region) || ['美洲', '北美洲', '南美洲'].includes(c.sub_region)) g = '美洲';
      else g = c.region || c.sub_region || '其他';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g)!.push(c);
    });
    const order = activeTab === 'global'
      ? ['欧洲', '亚洲', '非洲', '美洲', '大洋洲', '南极洲']
      : ['华东', '西南', '华南', '华中', '西北', '华北', '东北', '神州'];
    return [...groups.entries()].sort((a, b) => {
      const ia = order.indexOf(a[0]); const ib = order.indexOf(b[0]);
      return (ia === -1 ? order.length : ia) - (ib === -1 ? order.length : ib);
    });
  }, [filteredCountries, activeTab]);
  const forceOpen = Boolean(searchQuery.trim()) || selectedRegion !== 'all';

  const REGIONS = activeTab === 'global' 
    ? ['all', '欧洲', '亚洲', '非洲', '美洲', '大洋洲', '南极洲'] 
    : ['all', '华东', '西南', '华南', '华中', '西北', '华北', '东北'];

  const REGION_EN: Record<string, string> = {
    '欧洲': 'Europe', '亚洲': 'Asia', '非洲': 'Africa', '美洲': 'Americas', '大洋洲': 'Oceania', '南极洲': 'Antarctica',
    '华东': 'East China', '西南': 'Southwest', '华南': 'South China', '华中': 'Central China', '西北': 'Northwest', '华北': 'North China', '东北': 'Northeast',
    '中国': 'China', '神州': 'China', '北美洲': 'North America', '南美洲': 'South America', '南极': 'Antarctica',
    '东亚': 'East Asia', '东南亚': 'Southeast Asia', '中东': 'Middle East', '中亚': 'Central Asia', '南亚': 'South Asia',
    '中欧': 'Central Europe', '北欧': 'Northern Europe', '南欧': 'Southern Europe',
    '中美': 'Central America', '北美': 'North America', '南美': 'South America',
    '东非': 'East Africa', '北非': 'North Africa', '南非': 'Southern Africa',
  };
  const regionLabel = (r?: string) => (r ? t(lang, r, REGION_EN[r] || r) : '');
  const countryName = (c: Country) => lang === 'en' ? (c.name_en || c.name_cn) : lang === 'zh' ? c.name_cn : `${c.name_cn}${c.name_en ? ` / ${c.name_en}` : ''}`;
  const worksLabel = (n: number) => t(lang, `${n} 款作品`, `${n} ${n === 1 ? 'work' : 'works'}`);

  // 加载完成前计数显示省略号，避免 Supabase 数据到达前“0”闪现误导访客
  const globalCountLabel = loading ? '…' : globalCountriesList.length;
  const chinaCountLabel = loading ? '…' : chinaCountriesList.length;
  const showingLabel = loading ? '…' : filteredCountries.length;

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-8">
      {/* Top Banner Header */}
      <div className="relative rounded-[2rem] overflow-hidden bg-[#17251B] text-[#f6f2eb] p-6 md:p-12 border border-[#d2c4ad]/25 shadow-[0_24px_60px_-24px_rgba(23,37,27,0.55)]">
        {/* 顶部底图：随当前选中产地风景变化，缓慢推近；深绿渐变压暗保证文字对比 */}
        <img key={selectedCountry?.id || 'hero'} src={selectedCountry?.scenery_url || selectedCountry?.image_url || '/home-hero-bg.webp'} alt="" aria-hidden
          className="absolute inset-0 w-full h-full object-cover object-center opacity-45 scale-105 transition-opacity duration-700" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#17251B]/95 via-[#17251B]/78 to-[#17251B]/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#17251B]/85 via-transparent to-[#17251B]/25" />
        <div className="absolute inset-x-6 md:inset-x-12 top-5 h-px bg-gradient-to-r from-transparent via-[#d2c4ad]/50 to-transparent" />
        <LogoWatermark size={180} opacity={0.05} />
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#d2c4ad]/20 border border-[#d2c4ad]/30 text-[#d2c4ad] text-xs font-serif">
              <Compass className="w-3.5 h-3.5" />
              <span>{t(lang, `ORIGINS · 涵盖 ${globalCountLabel} 处全球产地地标与 ${chinaCountLabel} 处中国原生产地地标`, `ORIGINS · ${globalCountLabel} global origin landmarks and ${chinaCountLabel} Chinese origin landmarks`)}</span>
            </div>
            <h1 className="font-serif text-4xl md:text-6xl text-white font-normal leading-[1.05] tracking-wide">
              {t(lang, "寻香世界", "Global Botanicals Atlas")}
            </h1>
            <p className="text-sm md:text-[15px] text-[#d8d0c2] leading-relaxed max-w-xl">
              {t(lang, `从极境撷取芳香，因世界元于一息。每一处产地，都标注纬度、海拔与气候——香从哪里来，一眼可溯。`, `Gathered from the far reaches of the earth, for the world breathes as one. Every origin is traced to its latitude, altitude and climate.`)}
            </p>
          </div>

          {/* Mode Switch Tabs */}
          <div className="flex bg-black/30 backdrop-blur-md p-1.5 rounded-2xl border border-[#d2c4ad]/35 self-start md:self-auto shadow-lg">
            <button
              onClick={() => { setActiveTab('global'); setSelectedRegion('all'); }}
              className={`px-5 py-2.5 rounded-xl text-xs font-serif transition-all flex items-center gap-2 ${
                activeTab === 'global'
                  ? 'bg-[#d2c4ad] text-[#2D2D2A] font-bold shadow'
                  : 'text-[#b4aca2] hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{t(lang, "全球寻香地图", "World Atlas")}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 font-mono">({globalCountLabel})</span>
            </button>
            <button
              onClick={() => { setActiveTab('china'); setSelectedRegion('all'); }}
              className={`px-5 py-2.5 rounded-xl text-xs font-serif transition-all flex items-center gap-2 ${
                activeTab === 'china'
                  ? 'bg-[#d2c4ad] text-[#2D2D2A] font-bold shadow'
                  : 'text-[#b4aca2] hover:text-white'
              }`}
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>{t(lang, "中国寻香地图", "China Atlas")}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 font-mono">({chinaCountLabel})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-[#F9F7F2] p-4 rounded-2xl border border-[#2D2D2A]/10 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => setIsFilterExpanded(!isFilterExpanded)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#2D2D2A]/15 text-xs font-serif text-[#2D2D2A] hover:border-[#8C7E6A] transition-all whitespace-nowrap"
          >
            <span>{t(lang, '筛选', 'Filter')}: {selectedRegion === 'all' ? t(lang, activeTab === 'global' ? '全部国家' : '全部地标', activeTab === 'global' ? 'All Countries' : 'All Landmarks') : regionLabel(selectedRegion)}</span>
            {isFilterExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8C7E6A]" />
            <input
              type="text"
              placeholder={t(lang, "搜索产地、植物、或寻香笔记...", "Search origins, plants, or field notes...")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] pl-9 pr-9 py-2 rounded-xl bg-white border border-[#2D2D2A]/15 text-sm md:text-xs text-[#2D2D2A] placeholder:text-[#8C7E6A]/80 focus:outline-none focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 transition"
            />
            {searchQuery && (
              <button aria-label={t(lang, '清空搜索', 'Clear search')} onClick={() => setSearchQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full text-[#8C7E6A] hover:bg-[#F7F3EA] hover:text-[#2D2D2A] transition">×</button>
            )}
          </div>
        </div>

        {isFilterExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            transition={{ duration: 0.3 }}
            className="flex flex-wrap gap-2 pt-2 border-t border-[#2D2D2A]/10 overflow-hidden"
          >
          {REGIONS.map((r) => {
            const count = loading ? '…' : (regionCounts[r] || 0);
            return (
              <button
                key={r}
                onClick={() => setSelectedRegion(r)}
                className={`px-4 py-2 rounded-xl text-xs font-serif whitespace-nowrap transition-all flex items-center gap-1.5 ${
                  selectedRegion === r
                    ? 'bg-[#2D2D2A] text-[#d2c4ad] font-bold shadow-sm'
                    : 'bg-white text-[#8C7E6A] hover:bg-[#DED9D2]'
                }`}
              >
                <span>{r === 'all' ? t(lang, activeTab === 'global' ? '全部国家' : '全部地标', activeTab === 'global' ? 'All Countries' : 'All Landmarks') : regionLabel(r)}</span>
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${selectedRegion === r ? 'bg-white/20 text-[#d2c4ad]' : 'bg-[#2D2D2A]/5 text-[#8C7E6A]'}`}>
                  {count}
                </span>
              </button>
            );
          })}
          </motion.div>
        )}
      </div>

      {/* Main Content Layout: Left Grid / Right Detail View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left List of Destinations */}
        <div className="lg:col-span-5 space-y-4 max-h-[780px] overflow-y-auto pr-1">
          <div className="text-xs text-[#8C7E6A] font-mono flex items-center justify-between">
            <span>{t(lang, `共 ${showingLabel} 处产地`, `SHOWING ${showingLabel} ORIGIN DESTINATIONS`)}</span>
            <span>{t(lang, "点击卡片放大阅读", "TAP A CARD FOR LARGE VIEW")}</span>
          </div>

          {loading ? (
            <div className="py-20 text-center text-xs text-[#8C7E6A] animate-pulse">
              {t(lang, "加载寻香地图档案中...", "Loading the atlas...")}
            </div>
          ) : filteredCountries.length === 0 ? (
            <div className="py-14 text-center bg-[#F9F7F2] rounded-3xl border border-dashed border-[#d2c4ad]/70 p-6 space-y-3">
              <Compass className="w-6 h-6 mx-auto text-[#d2c4ad]" />
              <p className="font-serif text-sm text-[#2D2D2A]">{t(lang, '这片土地，暂未留下寻香足迹', 'No footprints here yet')}</p>
              <p className="text-xs text-[#8C7E6A]">{t(lang, '换个产地、植物名，或清空搜索看全部。', 'Try another origin or plant, or clear the search.')}</p>
              <button onClick={() => { setSearchQuery(''); setSelectedRegion('all'); }} className="min-h-[44px] px-5 rounded-full bg-[#2D2D2A] text-[#d2c4ad] text-xs font-serif hover:bg-[#17251B] transition">{t(lang, '查看全部产地', 'View all origins')}</button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* 热门产地置顶：代表作品最多，直达免下翻 */}
              {!forceOpen && hotCountries.length > 0 && (
                <div>
                  <div className="flex items-center gap-3 mb-2.5">
                    <span className="text-[10px] font-mono tracking-[0.22em] text-[#8C7E6A]">{t(lang, '代表作品最多的产地', 'TOP ORIGINS BY WORKS')}</span>
                    <span className="flex-1 h-px bg-gradient-to-r from-[#d2c4ad]/70 to-transparent" />
                  </div>
                  {/* 网格平铺一眼看全，不横滑：手机2列 / 平板与桌面左栏4列×2行 */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {hotCountries.map((c, i) => {
                      const sel = selectedCountry?.id === c.id;
                      return (
                      <button key={c.id} onClick={() => openReader(c)} aria-pressed={sel} aria-label={t(lang, `放大阅读 ${c.name_cn}`, `Open ${c.name_en || c.name_cn} in large view`)}
                        className={`group relative overflow-hidden rounded-2xl border text-left min-h-[76px] transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${sel ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/70 shadow-[0_10px_24px_-12px_rgba(140,109,63,0.65)]' : 'border-[#2D2D2A]/10 hover:border-[#d2c4ad] hover:shadow-[0_10px_24px_-14px_rgba(45,45,42,0.45)]'}`}>
                        <img loading="lazy" src={c.scenery_url || c.image_url} alt="" className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                        <span className={`absolute inset-0 ${sel ? 'bg-gradient-to-t from-[#17251B]/95 via-[#17251B]/55 to-[#17251B]/15' : 'bg-gradient-to-t from-black/85 via-black/45 to-black/10'}`} />
                        <span className="relative flex h-full flex-col justify-between p-2.5">
                          <span className="flex items-center justify-between">
                            <span className="font-mono text-[9px] tracking-widest text-[#d2c4ad]">{String(i + 1).padStart(2, '0')}</span>
                            <span className="font-mono text-[9px] px-1.5 py-0.5 rounded-full bg-black/35 backdrop-blur-sm text-[#f6f2eb]">{t(lang, `${productCountByCountry.get(c.id)} 款`, `${productCountByCountry.get(c.id)} ${productCountByCountry.get(c.id) === 1 ? 'work' : 'works'}`)}</span>
                          </span>
                          <span className="font-serif text-[13px] leading-tight text-white truncate">{countryName(c)}</span>
                        </span>
                      </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {/* 大洲/区域分组折叠 + 紧凑行 */}
              {groupedCountries.map(([group, list]) => {
                const open = forceOpen || openGroups[group] || list.some((c) => c.id === selectedCountry?.id);
                return (
                  <div key={group} className="rounded-2xl border border-[#2D2D2A]/10 bg-white overflow-hidden">
                    <button onClick={() => setOpenGroups((g) => ({ ...g, [group]: !open }))}
                      className="w-full flex items-center justify-between px-4 py-3 min-h-[44px] bg-[#F9F7F2] hover:bg-[#F7F3EA] transition-colors text-left">
                      <span className="font-serif text-sm text-[#2D2D2A]">{regionLabel(group)} <span className="font-mono text-[10px] text-[#8C7E6A]">{list.length}</span></span>
                      {open ? <ChevronUp className="w-4 h-4 text-[#8C7E6A]" /> : <ChevronDown className="w-4 h-4 text-[#8C7E6A]" />}
                    </button>
                    {open && (
                      <div className="divide-y divide-[#2D2D2A]/5">
                        {list.map((c) => {
                          const isSelected = selectedCountry?.id === c.id;
                          const n = productCountByCountry.get(c.id) || 0;
                          return (
                            <button key={c.id} onClick={() => openReader(c)} aria-label={t(lang, `放大阅读 ${c.name_cn}`, `Open ${c.name_en || c.name_cn} in large view`)}
                              className={`relative w-full flex items-center gap-3 px-3 py-2.5 min-h-[52px] text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D4AF37] ${isSelected ? 'bg-[#17251B] text-[#F9F7F2] before:absolute before:left-0 before:top-0 before:bottom-0 before:w-[3px] before:bg-gradient-to-b before:from-[#D4AF37] before:to-[#d2c4ad]' : 'hover:bg-[#F9F7F2] text-[#2D2D2A]'}`}>
                              <img loading="lazy" src={c.scenery_url || c.image_url} alt={countryName(c)} className="w-10 h-10 rounded-xl object-cover shrink-0 bg-[#F7F3EA] ring-1 ring-black/5" />
                              <span className="flex-1 min-w-0">
                                <span className={`block font-serif text-sm truncate ${isSelected ? 'text-[#d2c4ad]' : ''}`}>{countryName(c)}</span>
                                <span className={`block text-[10px] truncate ${isSelected ? 'text-[#b4aca2]' : 'text-[#8C7E6A]'}`}>{regionLabel(c.sub_region || c.region)}{c.visit_count > 0 ? ` · ${t(lang, `到访 ${c.visit_count} 次`, `Visited ${c.visit_count}x`)}` : ''}</span>
                              </span>
                              {n > 0 && <span className={`shrink-0 text-[10px] font-mono px-2 py-0.5 rounded-full ${isSelected ? 'bg-[#d2c4ad]/20 text-[#d2c4ad]' : 'bg-[#F7F3EA] text-[#8C6D3F] border border-[#d2c4ad]/60'}`}>{worksLabel(n)}</span>}
                              <ChevronRight className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#d2c4ad]' : 'text-[#2D2D2A]/30'}`} />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Selected Country Showcase Detail */}
        <div className="lg:col-span-7">
          {selectedCountry ? (
            <div className="sticky top-24 bg-white rounded-[2rem] border border-[#2D2D2A]/10 p-6 md:p-8 space-y-6 shadow-[0_24px_60px_-28px_rgba(45,45,42,0.35)]">
              {/* Header Photo Showcase */}
              <div role="button" tabIndex={0} aria-label={t(lang, '放大阅读该产地', 'Open this origin in large view')}
                onClick={() => selectedCountry && openReader(selectedCountry)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (selectedCountry) openReader(selectedCountry); } }}
                className="group relative h-64 md:h-80 rounded-[1.4rem] overflow-hidden ring-1 ring-black/5 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]">
                <img key={selectedCountry.id}
                  src={selectedCountry.scenery_url || selectedCountry.image_url}
                  alt={countryName(selectedCountry)}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-full bg-black/40 backdrop-blur-md border border-white/25 text-white text-xs font-serif group-hover:bg-black/60 transition-colors">
                  <Maximize2 className="w-3.5 h-3.5 text-[#d2c4ad]" />{t(lang, '放大阅读', 'Large view')}
                </span>

                <div className="absolute bottom-4 left-4 right-4 text-white space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-[10px] text-[#d2c4ad] font-mono">
                    <MapPin className="w-3 h-3" />
                    <span>LAT/LON: {selectedCountry.coordinates ? `${selectedCountry.coordinates[1]}°N, ${selectedCountry.coordinates[0]}°E` : 'LOCAL COORD'}</span>
                  </div>
                  <h2 className="font-serif text-2xl md:text-4xl text-white font-semibold">
                    {countryName(selectedCountry)}
                  </h2>
                  <p className="text-xs text-[#d2c4ad] font-light">
                    {t(lang, "地质及气候特质：", "Geology & climate: ")}{regionLabel(selectedCountry.sub_region || selectedCountry.region)}
                  </p>
                </div>
              </div>

              {/* Geographic Description */}
              <div className="space-y-3">
                <h4 className="text-xs uppercase tracking-widest text-[#8C7E6A] font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#8C7E6A]" />
                  <span>{t(lang, "元境地理与蒸馏环境", "Terroir & Distillation")}</span>
                </h4>
                <p className="text-xs md:text-sm text-[#2D2D2A] leading-relaxed">
                  {atlasDesc(selectedCountry)}
                </p>
                {selectedCountry.technical_info && (
                  <div className="p-3 rounded-xl bg-[#F9F7F2] border border-[#2D2D2A]/10 text-xs text-[#8C7E6A] font-mono">
                    ⚙️ {t(lang, "萃取指标", "Extraction notes")}: {selectedCountry.technical_info}
                  </div>
                )}
              </div>

              {/* Scent Explorer ERIC Journal */}
              {selectedCountry.eric_diary && (
                <div className="p-4 rounded-2xl bg-[#2c2a26] text-[#f6f2eb] border border-[#d2c4ad]/30 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#d2c4ad] font-serif">
                    <Compass className="w-4 h-4 text-[#d2c4ad]" />
                    <span className="font-semibold tracking-wide">{t(lang, "寻香人 ERIC 寻香日记", "ERIC\u2019S FIELD JOURNAL")}</span>
                  </div>
                  <p className="text-xs text-[#b4aca2] leading-relaxed italic">
                    “{atlasDiary(selectedCountry)}”
                  </p>
                </div>
              )}

              {/* Founder ALICE Aromatherapist Journal */}
              {selectedCountry.alice_diary && (
                <div className="p-4 rounded-2xl bg-[#16211a] text-[#f6f2eb] border border-[#d2c4ad]/30 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#d2c4ad] font-serif">
                    <BookOpen className="w-4 h-4 text-[#d2c4ad]" />
                    <span className="font-semibold tracking-wide">{t(lang, "创始人 ALICE 芳疗师日记", "FOUNDER ALICE\u2019S AROMATHERAPY JOURNAL")}</span>
                  </div>
                  <p className="text-xs text-[#b4aca2] leading-relaxed italic">
                    “{selectedCountry.alice_diary}”
                  </p>
                </div>
              )}

              {/* Connected Products */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs uppercase tracking-widest text-[#2D2D2A] font-semibold flex items-center justify-between">
                  <span>{t(lang, `该产地代表作品 · 单方优先 (${relatedProducts.length})`, `Signature Works From This Origin (${relatedProducts.length})`)}</span>
                  <span className="text-[10px] text-[#8C7E6A]">{t(lang, "产地关联", "ORIGIN LINKED")}</span>
                </h4>

                {relatedProducts.length === 0 ? (
                  <p className="text-xs text-[#8C7E6A] italic">{t(lang, "该产地暂无直接标注原产地的在售作品——寻香足迹先行，作品待补。", "No works are tagged to this origin yet — the journey is recorded, the works are to come.")}</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {relatedProducts.slice(0, 8).map((p) => (
                      <div
                        key={p.code}
                        onClick={() => onSelectProduct && onSelectProduct(p)}
                        className="p-3 rounded-xl border border-[#2D2D2A]/10 bg-[#F9F7F2] hover:bg-white hover:border-[#d2c4ad] hover:shadow-[0_12px_28px_-16px_rgba(45,45,42,0.4)] hover:-translate-y-0.5 transition-all duration-300 cursor-pointer flex items-center gap-3 group"
                      >
                        <img loading="lazy"
                          src={p.image}
                          alt={lang === 'en' ? (p.en || p.cn) : p.cn}
                          className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-serif text-xs font-semibold text-[#2D2D2A] group-hover:text-[#8C7E6A] truncate">
                            {lang === 'en' ? (p.en || p.cn) : p.cn}
                          </div>
                          <div className="text-[10px] text-[#8C7E6A] font-mono truncate">
                            {p.code} · {p.prices[0] ? formatPrice(p.prices[0], currency) : ''}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#2D2D2A] text-[#d2c4ad] font-serif">{t(lang, SERIES_LABEL[p.series]?.[0] || p.series, SERIES_LABEL[p.series]?.[1] || p.series)}</span>
                            <span className="text-[9px] text-[#8C7E6A] truncate">{lang === 'en' ? originEn(p.origin) : p.origin}</span>
                          </div>
                        </div>
                        {p.prices[0] && getStock(p.code) > 0 ? (
                          <button aria-label={t(lang, '加入购物车', 'Add to cart')}
                            onClick={(e) => { e.stopPropagation(); addToCart({ code: p.code, cn: p.cn, en: p.en, price: p.prices[0], qty: 1, image: p.image }); }}
                            className="shrink-0 min-h-[44px] px-3 rounded-full bg-[#2D2D2A] text-[#d2c4ad] text-[11px] font-serif hover:bg-[#8C7E6A] hover:text-white transition-colors">
                            {t(lang, '加购', 'Add')}
                          </button>
                        ) : (
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#8C7E6A] shrink-0" />
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {relatedProducts.length > 8 && (
                  <p className="text-[10px] text-[#8C7E6A]">{t(lang, `另有 ${relatedProducts.length - 8} 款来自该产地，可在馆藏按产地搜索查看。`, `${relatedProducts.length - 8} more from this origin — search the collection by origin.`)}</p>
                )}
              </div>
            </div>
          ) : (
            <div className="h-full min-h-[400px] flex items-center justify-center border border-dashed border-[#2D2D2A]/20 rounded-3xl p-8 text-center text-xs text-[#8C7E6A]">
              {t(lang, "请从左侧列表选择寻香地标以查看元境档案与寻香笔记", "Select an origin on the left to view its profile and field notes.")}
            </div>
          )}
        </div>
      </div>

      {/* 沉浸阅读大弹窗：大图 + 大字日记 + 代表作品；关闭/上下切换常驻顶栏 */}
      {readerOpen && selectedCountry && (
        <div className="fixed inset-0 z-[95] bg-[#101a13]/97 backdrop-blur-sm overflow-y-auto" role="dialog" aria-modal="true"
          aria-label={countryName(selectedCountry)} onClick={() => setReaderOpen(false)}>
          <div className="min-h-full" onClick={(e) => e.stopPropagation()}>
            {/* 顶栏：上一个 / 名称计数 / 下一个 / 关闭（安全区适配） */}
            <div className="sticky top-0 z-10 bg-[#101a13]/90 backdrop-blur-md border-b border-[#d2c4ad]/20"
              style={{ paddingTop: 'env(safe-area-inset-top)' }}>
              <div className="max-w-5xl mx-auto px-3 md:px-6 h-16 flex items-center gap-2">
                <button onClick={() => stepReader(-1)} aria-label={t(lang, '上一个产地', 'Previous origin')}
                  className="shrink-0 w-11 h-11 rounded-full border border-[#d2c4ad]/40 text-[#d2c4ad] flex items-center justify-center hover:bg-[#d2c4ad]/15 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]">
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <div className="flex-1 min-w-0 text-center">
                  <div className="font-serif text-base md:text-lg text-[#f6f2eb] truncate">{countryName(selectedCountry)}</div>
                  <div className="font-mono text-[10px] tracking-widest text-[#b4aca2]">
                    {readerIndex >= 0 ? `${readerIndex + 1} / ${filteredCountries.length}` : ''} · {regionLabel(selectedCountry.sub_region || selectedCountry.region)}
                  </div>
                </div>
                <button onClick={() => stepReader(1)} aria-label={t(lang, '下一个产地', 'Next origin')}
                  className="shrink-0 w-11 h-11 rounded-full border border-[#d2c4ad]/40 text-[#d2c4ad] flex items-center justify-center hover:bg-[#d2c4ad]/15 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]">
                  <ChevronRight className="w-5 h-5" />
                </button>
                <button onClick={() => setReaderOpen(false)} aria-label={t(lang, '关闭放大阅读', 'Close large view')} autoFocus
                  className="shrink-0 w-11 h-11 rounded-full bg-[#d2c4ad] text-[#17251B] flex items-center justify-center hover:bg-[#e5d9c3] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <article key={selectedCountry.id} className="max-w-5xl mx-auto px-4 md:px-6 pb-16" style={{ paddingBottom: 'max(4rem, env(safe-area-inset-bottom))' }}>
              {/* 大图 */}
              <div className="relative mt-4 md:mt-6 h-[42vh] md:h-[54vh] rounded-[1.6rem] overflow-hidden ring-1 ring-[#d2c4ad]/30 shadow-[0_32px_80px_-32px_rgba(0,0,0,0.8)]">
                <img src={selectedCountry.scenery_url || selectedCountry.image_url} alt={countryName(selectedCountry)}
                  className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4AF37]/70 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 md:bottom-7 md:left-8 md:right-8 text-white space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] text-[#d2c4ad] font-mono">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>LAT/LON: {selectedCountry.coordinates ? `${selectedCountry.coordinates[1]}°N, ${selectedCountry.coordinates[0]}°E` : 'LOCAL COORD'}</span>
                    {selectedCountry.visit_count > 0 && <span>· {t(lang, `到访 ${selectedCountry.visit_count} 次`, `Visited ${selectedCountry.visit_count}x`)}</span>}
                  </div>
                  <h2 className="font-serif text-3xl md:text-5xl font-semibold leading-tight">{countryName(selectedCountry)}</h2>
                  <p className="text-sm text-[#d2c4ad]">{t(lang, '地质及气候特质：', 'Geology & climate: ')}{regionLabel(selectedCountry.sub_region || selectedCountry.region)}</p>
                </div>
              </div>

              {/* 大字正文：易读行高与字号 */}
              <div className="max-w-3xl mx-auto mt-8 md:mt-10 space-y-8">
                <section className="space-y-3">
                  <h3 className="text-xs uppercase tracking-[0.25em] text-[#d2c4ad] font-semibold flex items-center gap-2">
                    <Sparkles className="w-4 h-4" /><span>{t(lang, '元境地理与蒸馏环境', 'Terroir & Distillation')}</span>
                  </h3>
                  <p className="text-base md:text-lg text-[#f0eadf] leading-[1.9]">{atlasDesc(selectedCountry)}</p>
                  {selectedCountry.technical_info && (
                    <div className="p-4 rounded-2xl bg-white/5 border border-[#d2c4ad]/25 text-sm text-[#d8d0c2] font-mono leading-relaxed">
                      ⚙️ {t(lang, '萃取指标', 'Extraction notes')}: {selectedCountry.technical_info}
                    </div>
                  )}
                </section>

                {selectedCountry.eric_diary && (
                  <section className="p-5 md:p-7 rounded-3xl bg-[#2c2a26] border border-[#d2c4ad]/30 space-y-3">
                    <div className="flex items-center gap-2 text-sm text-[#d2c4ad] font-serif">
                      <Compass className="w-4.5 h-4.5" />
                      <span className="font-semibold tracking-wide">{t(lang, '寻香人 ERIC 寻香日记', 'ERIC\u2019S FIELD JOURNAL')}</span>
                    </div>
                    <p className="text-base md:text-[17px] text-[#e8e2d4] leading-[1.95] italic">“{atlasDiary(selectedCountry)}”</p>
                  </section>
                )}
                {selectedCountry.alice_diary && (
                  <section className="p-5 md:p-7 rounded-3xl bg-[#16211a] border border-[#d2c4ad]/30 space-y-3">
                    <div className="flex items-center gap-2 text-sm text-[#d2c4ad] font-serif">
                      <BookOpen className="w-4.5 h-4.5" />
                      <span className="font-semibold tracking-wide">{t(lang, '创始人 ALICE 芳疗师日记', 'FOUNDER ALICE\u2019S AROMATHERAPY JOURNAL')}</span>
                    </div>
                    <p className="text-base md:text-[17px] text-[#e8e2d4] leading-[1.95] italic">“{selectedCountry.alice_diary}”</p>
                  </section>
                )}

                {/* 代表作品：可点详情（先关阅读层避免弹窗叠压）、可直接加购 */}
                <section className="space-y-4">
                  <h3 className="text-xs uppercase tracking-[0.25em] text-[#d2c4ad] font-semibold flex items-center justify-between gap-3">
                    <span>{t(lang, `该产地代表作品 · 单方优先 (${relatedProducts.length})`, `Signature Works From This Origin (${relatedProducts.length})`)}</span>
                    <span className="text-[10px] text-[#b4aca2] tracking-widest">{t(lang, '产地关联', 'ORIGIN LINKED')}</span>
                  </h3>
                  {relatedProducts.length === 0 ? (
                    <p className="text-sm text-[#b4aca2] italic leading-relaxed">{t(lang, '该产地暂无直接标注原产地的在售作品——寻香足迹先行，作品待补。', 'No works are tagged to this origin yet — the journey is recorded, the works are to come.')}</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {relatedProducts.slice(0, 8).map((p) => (
                        <div key={p.code} onClick={() => { setReaderOpen(false); onSelectProduct && onSelectProduct(p); }}
                          className="p-3.5 rounded-2xl border border-[#d2c4ad]/25 bg-white/[0.06] hover:bg-white/[0.1] hover:border-[#d2c4ad]/60 transition-colors cursor-pointer flex items-center gap-3.5 group">
                          <img loading="lazy" src={p.image} alt={lang === 'en' ? (p.en || p.cn) : p.cn} className="w-14 h-14 rounded-xl object-cover shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="font-serif text-sm font-semibold text-[#f6f2eb] group-hover:text-[#d2c4ad] truncate">{lang === 'en' ? (p.en || p.cn) : p.cn}</div>
                            <div className="text-[11px] text-[#b4aca2] font-mono truncate">{p.code} · {p.prices[0] ? formatPrice(p.prices[0], currency) : ''}</div>
                            <div className="mt-1.5 flex items-center gap-1.5">
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#d2c4ad] text-[#17251B] font-serif">{t(lang, SERIES_LABEL[p.series]?.[0] || p.series, SERIES_LABEL[p.series]?.[1] || p.series)}</span>
                              <span className="text-[10px] text-[#b4aca2] truncate">{lang === 'en' ? originEn(p.origin) : p.origin}</span>
                            </div>
                          </div>
                          {p.prices[0] && getStock(p.code) > 0 ? (
                            <button aria-label={t(lang, '加入购物车', 'Add to cart')}
                              onClick={(e) => { e.stopPropagation(); addToCart({ code: p.code, cn: p.cn, en: p.en, price: p.prices[0], qty: 1, image: p.image }); }}
                              className="shrink-0 min-h-[44px] px-4 rounded-full bg-[#D75437] text-white text-xs font-serif hover:bg-[#c4452a] transition-colors">
                              {t(lang, '加购', 'Add')}
                            </button>
                          ) : (
                            <ArrowUpRight className="w-4 h-4 text-[#d2c4ad] shrink-0" />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {relatedProducts.length > 8 && (
                    <p className="text-xs text-[#b4aca2]">{t(lang, `另有 ${relatedProducts.length - 8} 款来自该产地，可在馆藏按产地搜索查看。`, `${relatedProducts.length - 8} more from this origin — search the collection by origin.`)}</p>
                  )}
                </section>

                <BrandStoryEntry variant="dark" context="atlas" onBeforeNavigate={() => setReaderOpen(false)} />

                {/* 底部上下切换（长文读完不用回顶） */}
                <nav className="flex items-center justify-between gap-3 pt-2">
                  <button onClick={() => stepReader(-1)} className="min-h-[44px] px-4 rounded-full border border-[#d2c4ad]/40 text-[#d2c4ad] text-sm font-serif inline-flex items-center gap-1.5 hover:bg-[#d2c4ad]/15 transition-colors">
                    <ChevronLeft className="w-4 h-4" />{t(lang, '上一个产地', 'Previous')}
                  </button>
                  <button onClick={() => setReaderOpen(false)} className="min-h-[44px] px-5 rounded-full bg-[#d2c4ad] text-[#17251B] text-sm font-serif hover:bg-[#e5d9c3] transition-colors">
                    {t(lang, '回到寻香世界', 'Back to atlas')}
                  </button>
                  <button onClick={() => stepReader(1)} className="min-h-[44px] px-4 rounded-full border border-[#d2c4ad]/40 text-[#d2c4ad] text-sm font-serif inline-flex items-center gap-1.5 hover:bg-[#d2c4ad]/15 transition-colors">
                    {t(lang, '下一个产地', 'Next')}<ChevronRight className="w-4 h-4" />
                  </button>
                </nav>
              </div>
            </article>
          </div>
        </div>
      )}
    </div>
  );
};

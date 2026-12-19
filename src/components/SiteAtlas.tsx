import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { Globe, MapPin, Search, Sparkles, Navigation, ChevronRight, Compass, ArrowUpRight, Filter, BookOpen, Lock, Footprints , ChevronUp, ChevronDown } from 'lucide-react';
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

  const SERIES_LABEL: Record<string, [string, string]> = {
    yuan: ['元 · 单方', 'YUAN · Single'], he: ['合 · 复方', 'HE · Blend'],
    sheng: ['生 · 纯露', 'SHENG · Hydrosol'], jing: ['香 · 空间', 'XIANG · Space'],
  };

  // 左侧按大洲/区域分组（搜索或选定区域时自动展开）
  const groupedCountries = useMemo(() => {
    const groups = new Map<string, Country[]>();
    filteredCountries.forEach((c) => {
      const g = isAntarctica(c) ? '南极洲' : (c.region || c.sub_region || '其他');
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g)!.push(c);
    });
    return [...groups.entries()];
  }, [filteredCountries]);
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

  // 加载完成前计数显示省略号，避免 Supabase 数据到达前“0”闪现误导访客
  const globalCountLabel = loading ? '…' : globalCountriesList.length;
  const chinaCountLabel = loading ? '…' : chinaCountriesList.length;
  const showingLabel = loading ? '…' : filteredCountries.length;

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-8">
      {/* Top Banner Header */}
      <div className="relative rounded-3xl overflow-hidden bg-[#2c2a26] text-[#f6f2eb] p-6 md:p-10 border border-[#d2c4ad]/30 shadow-2xl">
        <div 
          className="absolute inset-0 opacity-20 bg-cover bg-center mix-blend-overlay"
          style={{ backgroundImage: `url('/home-hero-bg.webp')` }}
        />
        <LogoWatermark size={180} opacity={0.05} />
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#d2c4ad]/20 border border-[#d2c4ad]/30 text-[#d2c4ad] text-xs font-serif">
              <Compass className="w-3.5 h-3.5" />
              <span>{t(lang, `ORIGINS · 涵盖 ${globalCountLabel} 个全球元境国家与 ${chinaCountLabel} 个中国原生产地地标`, `ORIGINS · ${globalCountLabel} countries and ${chinaCountLabel} Chinese origin landmarks`)}</span>
            </div>
            <h1 className="font-serif text-3xl md:text-5xl text-white font-normal leading-tight">
              {t(lang, "寻香世界", "Global Botanicals Atlas")}
            </h1>
            <p className="text-xs md:text-sm text-[#b4aca2] leading-relaxed">
              {t(lang, `从极境撷取芳香，因世界元于一息。涵盖保加利亚、法国、埃及、马达加斯加、西班牙、海地、墨西哥、肯尼亚、阿根廷、巴西、柬埔寨、古巴、伊朗、哈萨克斯坦、卢森堡、马来西亚、毛里求斯、摩纳哥、波兰、葡萄牙、新加坡、南非、津巴布韦、冰岛、印度、印度尼西亚、约旦、荷兰、菲律宾、泰国、土耳其、阿联酋、越南、澳大利亚、新西兰等 ${globalCountLabel} 个全球元境国家与 ${chinaCountLabel} 个中国原生产地元境地标。每一款精油均精确标记原产地纬度、海拔与气候基因。`, `Gathered from the far reaches of the earth, for the world breathes as one. From Bulgaria, France and Egypt to Madagascar, Spain, Haiti and beyond — ${globalCountLabel} countries and ${chinaCountLabel} Chinese origin landmarks, each oil traced to its latitude, altitude and climate.`)}
            </p>
          </div>

          {/* Mode Switch Tabs */}
          <div className="flex bg-[#1a241e] p-1.5 rounded-2xl border border-[#d2c4ad]/30 self-start md:self-auto">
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
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-white border border-[#2D2D2A]/15 text-xs text-[#2D2D2A] focus:outline-none focus:border-[#8C7E6A]"
            />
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
            <span>{t(lang, "点击查看详情", "CLICK TO VIEW DETAILS")}</span>
          </div>

          {loading ? (
            <div className="py-20 text-center text-xs text-[#8C7E6A] animate-pulse">
              {t(lang, "加载寻香地图档案中...", "Loading the atlas...")}
            </div>
          ) : filteredCountries.length === 0 ? (
            <div className="py-16 text-center text-xs text-[#8C7E6A] bg-[#F9F7F2] rounded-2xl p-6">
              {t(lang, "未搜索到匹配的寻香地标，请尝试切换关键字。", "No matching origins found. Try a different keyword.")}
            </div>
          ) : (
            <div className="space-y-4">
              {/* 热门产地置顶：代表作品最多，直达免下翻 */}
              {!forceOpen && hotCountries.length > 0 && (
                <div>
                  <div className="text-[10px] font-mono tracking-widest text-[#8C7E6A] mb-2">{t(lang, '代表作品最多的产地', 'TOP ORIGINS BY WORKS')}</div>
                  <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                    {hotCountries.map((c) => (
                      <button key={c.id} onClick={() => setSelectedCountry(c)}
                        className={`shrink-0 px-3 py-2 rounded-full text-xs font-serif border transition-all ${selectedCountry?.id === c.id ? 'bg-[#2D2D2A] text-[#d2c4ad] border-[#d2c4ad]' : 'bg-white text-[#2D2D2A] border-[#2D2D2A]/15 hover:border-[#8C7E6A]'}`}>
                        {countryName(c)} <span className="font-mono text-[10px] opacity-70">{productCountByCountry.get(c.id)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {/* 大洲/区域分组折叠 + 紧凑行 */}
              {groupedCountries.map(([group, list]) => {
                const open = forceOpen || openGroups[group] || list.some((c) => c.id === selectedCountry?.id);
                return (
                  <div key={group} className="rounded-2xl border border-[#2D2D2A]/10 bg-white overflow-hidden">
                    <button onClick={() => setOpenGroups((g) => ({ ...g, [group]: !open }))}
                      className="w-full flex items-center justify-between px-4 py-3 min-h-[44px] bg-[#F9F7F2] text-left">
                      <span className="font-serif text-sm text-[#2D2D2A]">{regionLabel(group)} <span className="font-mono text-[10px] text-[#8C7E6A]">{list.length}</span></span>
                      {open ? <ChevronUp className="w-4 h-4 text-[#8C7E6A]" /> : <ChevronDown className="w-4 h-4 text-[#8C7E6A]" />}
                    </button>
                    {open && (
                      <div className="divide-y divide-[#2D2D2A]/5">
                        {list.map((c) => {
                          const isSelected = selectedCountry?.id === c.id;
                          const n = productCountByCountry.get(c.id) || 0;
                          return (
                            <button key={c.id} onClick={() => setSelectedCountry(c)}
                              className={`w-full flex items-center gap-3 px-3 py-2.5 min-h-[52px] text-left transition-colors ${isSelected ? 'bg-[#2D2D2A] text-[#F9F7F2]' : 'hover:bg-[#F9F7F2] text-[#2D2D2A]'}`}>
                              <img loading="lazy" src={c.scenery_url || c.image_url} alt={c.name_cn} className="w-10 h-10 rounded-lg object-cover shrink-0 bg-gray-200" />
                              <span className="flex-1 min-w-0">
                                <span className={`block font-serif text-sm truncate ${isSelected ? 'text-[#d2c4ad]' : ''}`}>{countryName(c)}</span>
                                <span className={`block text-[10px] truncate ${isSelected ? 'text-[#b4aca2]' : 'text-[#8C7E6A]'}`}>{regionLabel(c.sub_region || c.region)}{c.visit_count > 0 ? ` · ${t(lang, `到访 ${c.visit_count} 次`, `Visited ${c.visit_count}x`)}` : ''}</span>
                              </span>
                              {n > 0 && <span className={`shrink-0 text-[10px] font-mono px-2 py-0.5 rounded-full ${isSelected ? 'bg-[#d2c4ad]/20 text-[#d2c4ad]' : 'bg-[#F7F3EA] text-[#8C6D3F] border border-[#d2c4ad]/60'}`}>{t(lang, `${n} 款作品`, `${n} works`)}</span>}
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
            <div className="sticky top-24 bg-white rounded-3xl border border-[#2D2D2A]/10 p-6 md:p-8 space-y-6 shadow-xl">
              {/* Header Photo Showcase */}
              <div className="relative h-64 md:h-80 rounded-2xl overflow-hidden">
                <img
                  src={selectedCountry.scenery_url || selectedCountry.image_url}
                  alt={selectedCountry.name_cn}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

                <div className="absolute bottom-4 left-4 right-4 text-white space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-[10px] text-[#d2c4ad] font-mono">
                    <MapPin className="w-3 h-3" />
                    <span>LAT/LON: {selectedCountry.coordinates ? `${selectedCountry.coordinates[1]}°N, ${selectedCountry.coordinates[0]}°E` : 'LOCAL COORD'}</span>
                  </div>
                  <h2 className="font-serif text-2xl md:text-4xl text-white font-semibold">
                    {countryName(selectedCountry)}
                  </h2>
                  <p className="text-xs text-[#d2c4ad] font-light">
                    {t(lang, "地质及气候特质", "Geology & climate")}：{regionLabel(selectedCountry.sub_region || selectedCountry.region)}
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
                        className="p-3 rounded-xl border border-[#2D2D2A]/10 bg-[#F9F7F2] hover:bg-white hover:border-[#8C7E6A] transition-all cursor-pointer flex items-center gap-3 group"
                      >
                        <img loading="lazy"
                          src={p.image}
                          alt={p.cn}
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
                            <span className="text-[9px] text-[#8C7E6A] truncate">{p.origin}</span>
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
    </div>
  );
};

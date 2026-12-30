import React, { useState, useEffect, Suspense } from 'react';
import { lazyWithRetry, preloadOnIdle } from './lib/lazyWithRetry';
import { RetryableLazy } from './components/ChunkBoundary';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Header } from './components/Header';
import { SiteHome } from './components/SiteHome';
const BrandStory = lazyWithRetry(() => import('./components/BrandStory').then(m => ({ default: m.BrandStory })), 'brand-story');
import { ProductCatalog } from './components/ProductCatalog';
const loadProductDetail = () => import('./components/ProductDetailV2').then(m => ({ default: m.ProductDetailV2 }));
import { usePicks } from './data/picksConfig';
const AIScentConsultant = lazyWithRetry(() => import('./components/AIScentConsultant').then(m => ({ default: m.AIScentConsultant })), 'ai');
const UserProfileView = lazyWithRetry(() => import('./components/UserProfileView').then(m => ({ default: m.UserProfileView })), 'profile');
import { FloatingSocialDock } from './components/FloatingSocialDock';
const loadAmbient = () => import('./components/AmbientSoundscape').then(m => ({ default: m.AmbientSoundscape }));
const SiteAtlas = lazyWithRetry(() => import('./components/SiteAtlas').then(m => ({ default: m.SiteAtlas })), 'atlas');
const AdminRouter = lazyWithRetry(() => import('./admin/router'), 'admin');
import { BrandOpeningSplash } from './components/BrandOpeningSplash';
import { ReadingProgressBar } from './components/ReadingProgressBar';
import { MonthlyScentJournal } from './components/MonthlyScentJournal';
import { ProductItem } from './types';
const loadCartDrawer = () => import('./components/CartDrawer').then(m => ({ default: m.CartDrawer }));
const CuratedPavilion = lazyWithRetry(() => import('./components/CuratedPavilion').then(m => ({ default: m.CuratedPavilion })), 'pavilion');
const PoliciesPage = lazyWithRetry(() => import('./components/PoliciesPage').then(m => ({ default: m.PoliciesPage })), 'policies');
import { useCart } from './context/CartContext';
import { useWishlist } from './hooks/useWishlist';
import { ShieldCheck, ArrowUp, ShoppingBag, X } from 'lucide-react';
import { FOUNDING_YEAR, YEAR_RANGE_TEXT } from './utils/brandConstants';
import { CURATED_PRODUCTS, TEST_PAYPAL_CODE, TEST_PAYPAL_PRODUCT } from './data/commerce';
import { ALL_PRODUCTS } from './data/catalogData';
import { usdInt, parseCnyPrice } from './lib/useCurrency';
import { MARKETS, marketOfCurrency, hasManualMarket, markManualMarket, suggestionDismissed, dismissSuggestion, fetchIpMarketSuggestion, type Market } from './lib/market';
import { track } from './lib/track';
import { prefetchProductCopy } from './data/productCopy';

// 性能专项（2026-12-29）：非首屏 Tab/后台/详情/购物车懒加载，骨架兜底不白屏。
// 首页与馆藏（主链路）保持静态引入，规避历史 React.lazy 白屏问题。
const TabFallback = () => {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 10000); return () => clearTimeout(t); }, []);
  return (
  <div className="max-w-7xl mx-auto px-4 py-16 w-full" aria-busy="true">
    <div className="skeleton-breathe h-8 w-48 rounded-lg bg-[#e7e0d4] mb-6" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {[0,1,2,3].map(i => <div key={i} className="skeleton-breathe aspect-[4/5] rounded-2xl bg-[#e7e0d4]" />)}
    </div>
    {slow && (
      <div className="mt-8 text-center">
        <p className="text-sm text-[#7A6C55] mb-3">加载有点慢，可能是网络或版本更新。点重试即可。</p>
        <button onClick={() => window.location.reload()} className="px-6 min-h-[44px] rounded-full bg-[#1A2E1A] text-[#f6f2eb] text-sm font-bold active:scale-95 transition-transform">重新加载</button>
      </div>
    )}
  </div>
  );
};

// 详情骨架：首次打开详情 chunk 加载期间有形骨架（不再 fallback=null 空等），
// >8s 未就绪显示人话重试+关闭，绝不无限挂起。
const DetailFallback = ({ onClose }: { onClose: () => void }) => {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 8000); return () => clearTimeout(t); }, []);
  return (
    <div className="fixed inset-0 z-[120] bg-[#f6f2eb] overflow-hidden" aria-busy="true" role="dialog" aria-label="作品详情加载中">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <div className="skeleton-breathe aspect-[4/3] rounded-3xl bg-[#e7e0d4] mb-6" />
        <div className="skeleton-breathe h-8 w-2/3 rounded-lg bg-[#e7e0d4] mb-3" />
        <div className="skeleton-breathe h-4 w-1/2 rounded bg-[#e7e0d4] mb-8" />
        <div className="skeleton-breathe h-12 w-full rounded-full bg-[#e7e0d4]" />
        {slow ? (
          <div className="mt-10 text-center">
            <p className="text-sm text-[#7A6C55] mb-4">详情加载有点慢，可能是网络或版本更新。重试一下就好。</p>
            <div className="flex justify-center gap-3">
              <button onClick={() => window.location.reload()} className="px-6 min-h-[44px] rounded-full bg-[#1A2E1A] text-[#f6f2eb] text-sm font-bold active:scale-95 transition-transform">重新加载</button>
              <button onClick={onClose} className="px-6 min-h-[44px] rounded-full border border-[#d8cfbc] text-sm font-bold text-[#1A2E1A] active:scale-95 transition-transform">先关闭</button>
            </div>
          </div>
        ) : (
          <p className="mt-8 text-center text-xs tracking-[0.3em] text-[#7A6C55]">正在打开这件作品…</p>
        )}
      </div>
    </div>
  );
};

// 购物车抽屉骨架：首次打开 chunk 加载期间有形占位（不再 fallback=null 空等）
const CartFallback = () => (
  <div className="fixed inset-0 z-[120] bg-black/35" aria-busy="true" role="dialog" aria-label="购物车加载中">
    <div className="absolute right-0 top-0 h-full w-full max-w-md bg-[#f6f2eb] p-6">
      <div className="skeleton-breathe h-7 w-32 rounded-lg bg-[#e7e0d4] mb-6" />
      {[0, 1, 2].map(i => <div key={i} className="skeleton-breathe h-20 rounded-2xl bg-[#e7e0d4] mb-3" />)}
      <p className="mt-6 text-center text-xs tracking-[0.3em] text-[#7A6C55]">正在打开购物车…</p>
    </div>
  </div>
);

// 前台 Tab ↔ Hash 路由映射（刷新/前进后退保持当前页的常规方案）
const TAB_HASH: Record<string, string> = {
  home: '/',
  collection: '/collection',
  pavilion: '/pavilion',
  policies: '/policies',
  atlas: '/atlas',
  'ai-consult': '/ai',
  story: '/story',
  profile: '/profile',
  book: '/book',
  poster: '/poster',
};

const SERIES_KEYS = ['yuan', 'he', 'sheng', 'jing'];

// 从 hash 中解析馆藏系列参数（如 #/collection?series=yuan），无/非法值返回 null（全部）
const getSeriesFromHash = (): string | null => {
  const m = window.location.hash.match(/[?&]series=([a-z]+)/);
  return m && SERIES_KEYS.includes(m[1]) ? m[1] : null;
};

// 产品直达链接：#/collection?product=Y-M-054（IG/分享流量直达单品详情）
const getProductCodeFromHash = (): string | null => {
  const m = window.location.hash.match(/[?&]product=([A-Za-z0-9-]+)/);
  return m ? m[1].toUpperCase() : null;
};

const getTabFromHash = (): string => {
  const h = window.location.hash;
  if (h.includes('/admin')) return 'admin';
  if (h.includes('/policies')) return 'policies';
  if (h.includes('/pavilion')) return 'pavilion';
  if (h.includes('/collection')) return 'collection';
  if (h.includes('/atlas')) return 'atlas';
  if (h.includes('/ai')) return 'ai-consult';
  if (h.includes('/story')) return 'story';
  if (h.includes('/profile')) return 'profile';
  if (h.includes('/book')) return 'book';
  if (h.includes('/poster')) return 'poster';
  return 'home';
};


class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  constructor(props: any) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('💥 ErrorBoundary caught:', error); }
  render() {
    if (this.state.error) {
      return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#2c2a26', padding: 24 }}>
          <div style={{ maxWidth: 420, width: '100%', textAlign: 'center' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🪷</div>
            <h2 style={{ color: '#d2c4ad', fontFamily: 'serif', fontSize: 20, marginBottom: 10 }}>页面加载遇到一点小问题</h2>
            <p style={{ color: '#b4aca2', fontSize: 13, marginBottom: 20 }}>请刷新页面重试，或稍后再来。已记录错误信息便于我们排查。</p>
            <button
              onClick={() => window.location.reload()}
              style={{ background: '#d2c4ad', color: '#2c2a26', border: 'none', borderRadius: 12, padding: '12px 32px', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}
            >
              刷新页面
            </button>
            <p style={{ color: '#7a7368', fontSize: 10, marginTop: 16, fontFamily: 'monospace' }}>{this.state.error.message}</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  // 本月严选名单（Supabase site_config 优先，静态回退）：决定详情是否主推呈现（金边/3D/徽章）
  const picks = usePicks();
  const [activeTab, setActiveTab] = useState<string>(getTabFromHash);
  const [collectionSeries, setCollectionSeries] = useState<string | null>(getSeriesFromHash);
  const navigate = useNavigate();
  const location = useLocation();

  // 路由（react-router location）→ 同步 tab：前进/后退/手动改地址栏都以此为准
  useEffect(() => {
    const t = getTabFromHash();
    setActiveTab((prev) => (prev === t ? prev : t));
    setCollectionSeries(getSeriesFromHash());
    // 路由切换 → 页面回到最上方（手机端点击栏目入口后默认显示顶部；双保险兼容 iOS）
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [location]);
  const goCollectionSeries = (series: string) => {
    setCollectionSeries(series);
    setActiveTab('collection');
    navigate(`/collection?series=${series}`);
  };
  // 后台 tab → #/admin 路由（仅当 hash 尚未进入后台时导航；避免 #/admin/login 被踢回 #/admin 死循环）
  useEffect(() => {
    if (activeTab === 'admin' && !window.location.hash.includes('/admin')) navigate('/admin');
  }, [activeTab, navigate]);

  // 前台 tab 切换 → 同步 hash（刷新/分享链接留在当前页）
  useEffect(() => {
    if (activeTab === 'admin') return;
    const target = TAB_HASH[activeTab];
    if (target && !window.location.hash.includes(target) && !window.location.hash.includes('/admin')) {
      navigate(target);
    }
  }, [activeTab, navigate]);

  // 手动改地址栏只触发 hashchange、不触发 popstate，HashRouter 感知不到。
  // 桥接只按 hash 直接同步 tab 状态，不在原生事件里调 router navigate：
  // navigate 会触发 location 变化，进而与“tab→hash 同步”effect 竞态，
  // 曾导致手动改地址栏后页面白屏、地址被改回旧页（2026-12-01 三次复现）。
  // （前进/后退同时触发 popstate 与 hashchange：popstate 走 location effect，
  //  hashchange 再按同一 hash 同步一次 tab，两路收敛，无重复跳转。
  //  手动改址后 router location 会短暂滞后，但站内全部导航均用绝对路径，
  //  不依赖 router location；下一次前进/后退或站内导航即恢复一致。）
  useEffect(() => {
    const onHashChange = () => {
      const t = getTabFromHash();
      setActiveTab((prev) => (prev === t ? prev : t));
      setCollectionSeries(getSeriesFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // 栏目切换 → 页面始终回到最上方（手机端点击任何入口默认显示页面顶部）
  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [activeTab]);
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  // 漏斗埋点：产品详情打开（含深链直达）记 product_view，无 PII
  useEffect(() => {
    if (selectedProduct?.code) track('product_view', { productCode: selectedProduct.code });
  }, [selectedProduct?.code]);
  // 打开详情时把 product 参数写进 hash（replaceState 不触发 hashchange），
  // 地址栏即为可分享直达链接；关闭时移除参数。后台路径不写。
  const openProduct = (p: ProductItem) => {
    setSelectedProduct(p);
    try {
      const h = window.location.hash || '#/';
      if (!h.includes('/admin') && p?.code) {
        const base = h.split('?')[0];
        const params = new URLSearchParams(h.split('?')[1] || '');
        params.set('product', p.code);
        window.history.replaceState(null, '', `${base}?${params.toString()}`);
      }
    } catch { /* noop */ }
  };
  const closeProduct = () => {
    setSelectedProduct(null);
    try {
      const h = window.location.hash || '#/';
      if (h.includes('product=')) {
        const base = h.split('?')[0];
        const params = new URLSearchParams(h.split('?')[1] || '');
        params.delete('product');
        const qs = params.toString();
        window.history.replaceState(null, '', qs ? `${base}?${qs}` : base);
      }
    } catch { /* noop */ }
  };
  // 冷启动/手动改址带 product 参数 → 直达打开对应作品详情
  useEffect(() => {
    const openFromHash = () => {
      const code = getProductCodeFromHash();
      if (!code) return;
      const found = ALL_PRODUCTS.find((x) => x.code === code)
        || (code === TEST_PAYPAL_CODE ? TEST_PAYPAL_PRODUCT : undefined);
      if (found) setSelectedProduct((prev) => (prev?.code === code ? prev : found));
    };
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    return () => window.removeEventListener('hashchange', openFromHash);
  }, []);
  const [soundscapePlaying, setSoundscapePlaying] = useState<boolean>(false);
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      const h = window.location.hash;
      const isHome = !h || h === '#/' || h === '#';
      if (!isHome || getProductCodeFromHash()) return false;
      if (sessionStorage.getItem('unio_splash_seen')) return false;
      sessionStorage.setItem('unio_splash_seen', '1');
      return true;
    } catch { return !getProductCodeFromHash(); }
  });
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [cartAutoCheckout, setCartAutoCheckout] = useState<boolean>(false);
  // 语言模式：bi=中英同现（默认）/ zh=纯中文 / en=纯英文
  const [lang, setLang] = useState<'bi' | 'zh' | 'en'>(() => {
    try { return (localStorage.getItem('unio_lang') as 'bi' | 'zh' | 'en') || 'en'; } catch { return 'en'; }
  });
  const [currency, setCurrency] = useState<'USD' | 'CNY'>(() => {
    try { return (localStorage.getItem('unio_currency') as 'USD' | 'CNY') || 'USD'; } catch { return 'USD'; }
  });
  useEffect(() => {
    document.documentElement.dataset.currency = currency;
    try { localStorage.setItem('unio_currency', currency); } catch { /* noop */ }
  }, [currency]);
  // 双市场：手动切换最高优先；IP 只建议（可关闭提示条），永不自动切换/锁死
  const [marketSuggest, setMarketSuggest] = useState<Market | null>(null);
  const handleCurrencyChange = (c: 'USD' | 'CNY') => {
    markManualMarket(); setMarketSuggest(null);
    document.documentElement.dataset.currency = c; // 同步落 dataset，公告/价格即时刷新不需刷新页面
    window.dispatchEvent(new CustomEvent('unio-currency-change', { detail: c }));
    setCurrency(c);
  };
  useEffect(() => {
    if (hasManualMarket() || suggestionDismissed()) return;
    let alive = true;
    fetchIpMarketSuggestion().then((m) => {
      if (alive && m && m !== marketOfCurrency(currency)) setMarketSuggest(m);
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    document.documentElement.dataset.lang = lang;
    try { localStorage.setItem('unio_lang', lang); } catch { /* noop */ }
    // 空闲预取当前语言详情文案（不抢首屏，点开详情即就绪）
    prefetchProductCopy(lang === 'en' ? 'en' : 'zh');
    preloadOnIdle(loadProductDetail);
    // 购物车块同样空闲预载：转化关键路径，首次点开即出抽屉，不拖首屏
    preloadOnIdle(loadCartDrawer);
  }, [lang]);
  const [directCheckoutItems, setDirectCheckoutItems] = useState<any[] | null>(null);
  const { cart, cartTotal } = useCart();
  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const cartUsd = cart.reduce((a, i) => { const c = CURATED_PRODUCTS.find((x) => x.code === i.code); return a + (c ? c.priceUsd : usdInt(parseCnyPrice(i.price))) * i.qty; }, 0);
  const market = marketOfCurrency(currency);
  const shipThreshold = MARKETS[market].freeShipThreshold;
  const shipGap = Math.max(0, shipThreshold - (market === 'CN' ? cartTotal : cartUsd));
  const shipSym = market === 'CN' ? '¥' : '$';
  const [cartToast, setCartToast] = useState(false);
  const prevCartCount = React.useRef(cartCount);
  useEffect(() => {
    if (cartCount > prevCartCount.current) {
      setCartToast(true);
      const t = setTimeout(() => setCartToast(false), 4500);
      prevCartCount.current = cartCount;
      return () => clearTimeout(t);
    }
    prevCartCount.current = cartCount;
  }, [cartCount]);
  const { wishlistCodes, removeWishlistItems } = useWishlist();
  const [isMobile, setIsMobile] = useState<boolean>(false);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);


  useEffect(() => { // 错落浮现：进入视口才触发（此前挂载即播，滚动到时已播完）
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.documentElement.classList.add('js-reveal');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    const scan = () => document.querySelectorAll('.reveal-stagger:not(.is-visible), .reveal-once:not(.is-visible)').forEach((el) => io.observe(el));
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, []);

  useEffect(() => { // 卡片追光事件委托（桌面 hover，CSS 隔离触屏）
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      const el = (e.target as HTMLElement).closest?.('.spotlight-card') as HTMLElement | null;
      if (!el || raf) return;
      raf = requestAnimationFrame(() => { raf = 0; const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${e.clientX - r.left}px`);
        el.style.setProperty('--my', `${e.clientY - r.top}px`); });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // #/admin 路由 → 整页只渲染完整后台（登录/侧边栏/全部功能）
  if (window.location.hash.includes('/admin')) {
    return (<Suspense fallback={<TabFallback />}><AdminRouter /></Suspense>);
  }

  return (
    <ErrorBoundary>
    <div className="min-h-screen bg-[#F9F7F2] text-[#2D2D2A] font-sans flex flex-col selection:bg-[#2D2D2A] selection:text-[#F9F7F2] relative">
      
      {/* Top Viewport Reading Progress Bar - Hidden on mobile for performance */}
      {!isMobile && (
        <div className="no-print">
          <ReadingProgressBar activeTab={activeTab} />
        </div>
      )}

      {/* First Time Brand Opening Ceremony */}
      {showSplash && (
        <BrandOpeningSplash onComplete={() => setShowSplash(false)} />
      )}

      {/* 独立站公告条：免邮门槛分市场（US $49 / CN ¥299 暂定）+ 发货时效 + 支付 */}
      <div key={market} className="bg-[#2c2a26] text-[#d2c4ad] text-center text-[10px] sm:text-xs py-2 px-3 sm:px-4 whitespace-nowrap overflow-hidden text-ellipsis tracking-wide no-print">
        {cartCount > 0 ? (
          <button onClick={() => setCartOpen(true)} className="min-h-[24px] hover:text-[#FAF8F5] transition-colors">
            {shipGap > 0
              ? (lang === 'zh' ? `购物车还差 ${shipSym}${shipGap % 1 ? shipGap.toFixed(2) : shipGap} 免邮 · 点此查看` : `${shipSym}${shipGap % 1 ? shipGap.toFixed(2) : shipGap} away from free shipping · View cart`)
              : (lang === 'zh' ? `已满 ${shipSym}${shipThreshold}，本单免邮 · 点此结账` : `Free shipping unlocked (${shipSym}${shipThreshold}+) · Checkout`)}
          </button>
        ) : market === 'CN' ? (
          '满 ¥299 包邮（暂定）· 未满运费 ¥86（暂定）· GC-MS 实验室检测 · 微信/支付宝即将开通，暂时线下支付'
        ) : (<>
        {lang !== 'zh' && 'Free shipping over $49 · GC-MS lab-tested · COA on file · Secure PayPal checkout'}
        {lang === 'bi' && <span className="hidden sm:inline text-[#b4aca2]">　满 $49 包邮 · 中国发货</span>}
        {lang === 'zh' && '满 $49 包邮 · GC-MS 实验室检测 · 每批次 COA 归档 · PayPal 安全支付'}
        </>)}
      </div>
      {marketSuggest && (
        <div className="bg-[#efe7d8] text-[#5c4f38] text-center text-[11px] sm:text-xs py-2 px-3 flex items-center justify-center gap-3 no-print" role="status">
          <span>{marketSuggest === 'CN' ? '检测到您在中国，切换到中国市场（¥ 人民币）？' : 'Looks like you are outside China — switch to US market (USD)?'}</span>
          <button className="min-h-[32px] px-3 rounded-full bg-[#2c2a26] text-[#d2c4ad] font-semibold" onClick={() => handleCurrencyChange(MARKETS[marketSuggest].currency)}>{marketSuggest === 'CN' ? '切换到中国 ¥' : 'Switch to US $'}</button>
          <button className="min-h-[32px] px-2 underline underline-offset-2" onClick={() => { dismissSuggestion(); setMarketSuggest(null); }}>{marketSuggest === 'CN' ? '不用了' : 'No thanks'}</button>
        </div>
      )}

      {/* Top Header（直接挂根容器，sticky 才能相对视口固定） */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        soundscapePlaying={soundscapePlaying}
        toggleSoundscape={() => setSoundscapePlaying((prev) => !prev)}
        onSelectProduct={openProduct}
        isMobile={isMobile}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        lang={lang}
        onLangChange={setLang}
        currency={currency}
        onCurrencyChange={handleCurrencyChange}
      />

      {/* Floating Social & Fast Access Dock */}
      <div className="no-print">
        <FloatingSocialDock onNavigateTab={(tab) => setActiveTab(tab)} />
      </div>

      {/* Soundscape Control Widget */}
      {soundscapePlaying && (
        <div className="max-w-7xl mx-auto px-4 w-full pt-4 no-print">
          <RetryableLazy name="ambient" load={loadAmbient} fallback={null} errorTitle="氛围音" onClose={() => setSoundscapePlaying(false)}>
            {(AmbientSoundscape) => (
              <AmbientSoundscape
                isPlaying={soundscapePlaying}
                onTogglePlay={() => setSoundscapePlaying((prev) => !prev)}
              />
            )}
          </RetryableLazy>
        </div>
      )}

      {/* Main View Container */}
      <main className="flex-1 pb-16 overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 16, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 1.01 }}
            transition={{ 
              duration: 0.45, 
              ease: [0.22, 1, 0.36, 1] // Custom refined luxury ease-out
            }}
            className="w-full"
          >
          <Suspense fallback={<TabFallback />}>
            {activeTab === 'home' && (
              <SiteHome
                onSelectProduct={openProduct}
                onNavigateTab={(tab) => setActiveTab(tab)}
                onNavigateSeries={goCollectionSeries}
              />
            )}

            {(activeTab === 'story' || activeTab === 'brand-book') && (
              <BrandStory
                onSelectProduct={openProduct}
                onNavigateToCatalog={() => setActiveTab('collection')}
                isMobile={isMobile}
              />
            )}

            {/* #/book / #/poster 直达：此前主视图无对应分支，冷启动直达会空白；
                复用故事页并以画册/海报子页打开（画册直达为内嵌浏览，不自动全屏） */}
            {activeTab === 'book' && (
              <BrandStory
                onSelectProduct={openProduct}
                onNavigateToCatalog={() => setActiveTab('collection')}
                isMobile={isMobile}
                initialSubTab="handbook"
              />
            )}

            {activeTab === 'poster' && (
              <BrandStory
                onSelectProduct={openProduct}
                onNavigateToCatalog={() => setActiveTab('collection')}
                isMobile={isMobile}
                initialSubTab="poster"
              />
            )}

            {(activeTab === 'collection' || activeTab === 'series' || activeTab === 'catalog') && (
              <ProductCatalog
                onSelectProduct={openProduct}
                initialSeries={collectionSeries}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === 'pavilion' && <CuratedPavilion onSelectProduct={openProduct} onNavigateTab={setActiveTab} />}

            {activeTab === 'policies' && <PoliciesPage />}

            {activeTab === 'atlas' && (
              <SiteAtlas
                onSelectProduct={openProduct}
              />
            )}

            {activeTab === 'ai-consult' && (
              <AIScentConsultant 
                onNavigateProfile={() => setActiveTab('profile')}
                onSelectProduct={openProduct}
                onNavigateTab={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'profile' && (
              <UserProfileView
                onOpenCart={() => setCartOpen(true)}
                onDirectCheckout={(items) => setDirectCheckoutItems(items)}
                onSelectProduct={openProduct}
                onNavigateTab={(tab) => setActiveTab(tab)}
              />
            )}

            {(activeTab === 'admin' || window.location.hash.includes('/admin')) && (
              <AdminRouter />
            )}
          </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Monthly Scent Journal Subscription Footer */}
      <div className="no-print">
        <MonthlyScentJournal />
      </div>

      {/* High-End Minimalist Footer */}
      <footer className="border-t border-[#2D2D2A]/15 bg-[#EFEDE7] pt-10 pb-24 lg:pb-12 px-4 sm:px-6 text-xs text-[#2D2D2A]/80 font-sans no-print">
        <div className="max-w-7xl mx-auto space-y-8">
          
          {/* Main Footer Grid: 2 Cols on Mobile, 4 Cols on Desktop */}
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-8 border-b border-[#2D2D2A]/10 pb-8">
            
            {/* Brand Intro Column - Full width on mobile */}
            <div className="col-span-2 sm:col-span-2 md:col-span-1 space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-[#2c2a26] text-[#d2c4ad] font-serif font-semibold text-xs flex items-center justify-center shrink-0 border border-[#d2c4ad]/40 shadow-xs">
                  U
                </span>
                <div>
                  <span className="font-serif text-base text-[#2D2D2A] font-semibold tracking-wider block leading-none">
                    UNIO&nbsp;元香
                  </span>
                  <span className="font-mono text-[9px] text-[#8C7E6A] tracking-widest uppercase">
                    Aroma Sanctuary · 2003
                  </span>
                </div>
              </div>
              <p className="text-[11px] leading-relaxed font-light text-[#2D2D2A]/75 max-w-sm">
                {lang==='en'?'Since 2003. A fine fragrance house grown from real aromatherapy records, 105 places of origin and decades of formulas.':'始于 2003 年。一套从真实芳疗记录、全球 105 处产地地标原料与长期配方中生长出来的精品香气体系。'}
              </p>
              <div className="pt-1">
                <button 
                  onClick={() => setActiveTab('profile')}
                  className="px-3.5 py-1.5 rounded-full bg-[#2D2D2A] text-[#d2c4ad] text-[10px] font-mono tracking-wider hover:bg-[#2c2a26] transition-all inline-flex items-center gap-1.5 shadow-xs"
                >
                  <span>{lang==='en'?'My Orders & Profile':'我的健康与订单档案'}</span>
                  
                </button>
              </div>
            </div>

            {/* Col 1: Collection */}
            <div className="space-y-2.5">
              <div className="border-b border-[#2D2D2A]/10 pb-1.5">
                <span className="text-[#2D2D2A] font-serif font-semibold block text-[12px] tracking-wide">
                  {lang==='en'?'Collections':'馆藏陈列'}
                </span>
              </div>
              <ul className="space-y-1.5 text-[11px] text-[#2D2D2A]/75">
                <li><button onClick={() => goCollectionSeries('yuan')} className="hover:text-[#8C7E6A] transition-colors text-left">{lang==='en'?'Yuan · Single Oils & Carriers':'元 · 单方精油与基础油'}</button></li>
                <li><button onClick={() => goCollectionSeries('he')} className="hover:text-[#8C7E6A] transition-colors text-left">{lang==='en'?'He · Synergy Blends':'合 · 身心灵协同复方'}</button></li>
                <li><button onClick={() => goCollectionSeries('sheng')} className="hover:text-[#8C7E6A] transition-colors text-left">{lang==='en'?'Sheng · Botanical Hydrosols':'生 · 有机植物纯露水相'}</button></li>
                <li><button onClick={() => goCollectionSeries('jing')} className="hover:text-[#8C7E6A] transition-colors text-left">{lang==='en'?'Xiang · Space & Objects':'香 · 空间黑岩扩香器物'}</button></li>
              </ul>
            </div>

            {/* Col 2: Experience & Community */}
            <div className="space-y-2.5">
              <div className="border-b border-[#2D2D2A]/10 pb-1.5">
                <span className="text-[#2D2D2A] font-serif font-semibold block text-[12px] tracking-wide">
                  {lang==='en'?'Experience':'品牌体验'}
                </span>
              </div>
              <ul className="space-y-1.5 text-[11px] text-[#2D2D2A]/75">
                <li><button onClick={() => setActiveTab('story')} className="hover:text-[#8C7E6A] transition-colors text-left">{lang==='en'?'Our Story & Brand Book':'品牌故事与品牌画册'}</button></li>
                <li><button onClick={() => setActiveTab('atlas')} className="hover:text-[#8C7E6A] transition-colors text-left">{lang==='en'?'Origin Atlas (105 Landmarks)':'寻香地图 (全球元境地标)'}</button></li>
                <li><button onClick={() => setActiveTab('ai-consult')} className="hover:text-[#8C7E6A] transition-colors text-left">{lang==='en'?'Personal Scent Consultation':'一人一方智能调配与节气指南'}</button></li>
                <li><button onClick={() => setActiveTab('pavilion')} className="hover:text-[#8C7E6A] transition-colors text-left">{lang==='en'?'Monthly Picks · Curated':'严选好物 · 首发登记'}</button></li>
                <li><button onClick={() => setActiveTab('policies')} className="hover:text-[#8C7E6A] transition-colors text-left">{lang==='en'?'Shipping / Returns / Privacy':'发货 / 退换 / 隐私政策'}</button></li>
              </ul>
            </div>

            {/* Col 3: Atelier & Contact */}
            <div className="col-span-2 sm:col-span-1 space-y-2.5">
              <div className="border-b border-[#2D2D2A]/10 pb-1.5">
                <span className="text-[#2D2D2A] font-serif font-semibold block text-[12px] tracking-wide">
                  {lang==='en'?'Atelier & Contact':'工作室与联络'}
                </span>
              </div>
              <div className="space-y-1.5 text-[11px] text-[#2D2D2A]/75">
                <p>{lang==='en'?'Chengdu · Southwest Atelier':'成都 · 西南起点'}</p>
                <p>{lang==='en'?'Ningbo · Coastal Atelier':'宁波 · 海风据点'}</p>
                <p className="pt-0.5">{lang==='en'?'Xiaohongshu:':'小红书:'} <span className="font-medium text-[#2D2D2A]">UNIO元香</span> <span className="font-mono text-[9px] text-[#8C7E6A] block sm:inline">(UNIO_AROMA)</span></p>
                <p className="pt-0.5">{lang==='en'?'Email:':'邮箱:'} <a href="mailto:2026unio@gmail.com" className="font-medium text-[#2D2D2A] hover:text-[#D75437]">2026unio@gmail.com</a></p>
                <p className="font-mono text-[10px] text-[#8C7E6A] font-medium pt-1 tracking-wider">unioaroma.com</p>
              </div>
            </div>

          </div>

          {/* Footer Bottom Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-[#2D2D2A]/60 font-sans pt-2">
            <div className="flex items-center gap-2 text-center sm:text-left">
              <ShieldCheck className="w-4 h-4 text-[#8C7E6A] shrink-0" />
              <span>{lang==='en'?'COA & MSDS reports on file |':'COA & MSDS 全系检验报告归档 |'} Pure · Harmony · Life · Scent</span>
            </div>

            <div className="flex items-center gap-4">
              <button onClick={() => setActiveTab('story')} className="flex items-center gap-2 min-h-[44px] hover:text-[#2D2D2A] transition-colors" title={lang==='en'?'Meet Henry, our scent guide':'认识寻香向导 Henry'}>
                <img src="/henry-mascot.svg" alt="Henry" className="w-8 h-8 rounded-full object-cover ring-1 ring-[#D4AF37]/60" loading="lazy" />
                <span className="hidden sm:inline">{lang==='en'?'Henry · Scent Guide':'Henry · 寻香向导'}</span>
              </button>
              <span className="font-mono text-[10px] text-[#8C7E6A]">© {YEAR_RANGE_TEXT} UNIO AROMA</span>
              <button
                onClick={scrollToTop}
                className="p-2 rounded-full bg-[#DED9D2] hover:bg-[#2D2D2A] text-[#2D2D2A] hover:text-[#F9F7F2] transition-colors shadow-xs"
                title={lang==='en'?'Back to top':'回到顶部'}
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

        </div>
      </footer>

      {/* Product Detail：全量 V2 骨架；本月严选名单内为主推（金边+3D倾斜/光泽+徽章） */}
      {selectedProduct && (
      <RetryableLazy name="detail" load={loadProductDetail} fallback={<DetailFallback onClose={closeProduct} />} errorTitle="作品详情" onClose={closeProduct}>
        {(ProductDetailV2) => (
          <ProductDetailV2
            product={selectedProduct}
            featured={!!selectedProduct && picks.codes.includes(selectedProduct.code)}
            onClose={closeProduct}
            onSelectProduct={openProduct}
            onOpenCart={() => setCartOpen(true)}
          />
        )}
      </RetryableLazy>
      )}

      {/* 悬浮购物车入口：有商品时常驻右下角，随时可结算 */}
      {cartCount > 0 && !cartOpen && (
        <button
          onClick={() => { setCartAutoCheckout(true); setCartOpen(true); }}
          className="fixed z-[110] right-4 bottom-24 lg:bottom-8 flex items-center gap-2 pl-4 pr-5 py-3.5 rounded-full bg-[#D75437]/92 glass-pill text-white hover:bg-[#c4452a] active:scale-95 transition-all no-print"
          aria-label="打开购物车结算"
        >
          <span className="relative">
            <ShoppingBag className="w-5 h-5" />
            <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[#D75437] text-[10px] font-bold flex items-center justify-center">
              {cartCount > 99 ? '99+' : cartCount}
            </span>
          </span>
          <span className="text-sm font-bold">{lang==='en'?'Cart':'购物车'} · {currency==='USD' ? `$${cart.reduce((a,i)=>{const c=CURATED_PRODUCTS.find((x)=>x.code===i.code);return a+(c?c.priceUsd:usdInt(parseCnyPrice(i.price)))*i.qty;},0).toFixed(2).replace(/\.00$/,'')}` : `¥${cartTotal.toFixed(0)}`}</span>
          <span className="text-xs font-semibold bg-white/20 px-2 py-0.5 rounded-full">{lang==='en'?'Checkout':'去结算'}</span>
        </button>
      )}

      {/* 加购成功提示 */}
      {cartToast && !cartOpen && (
        <div className="fixed z-[115] left-1/2 -translate-x-1/2 bottom-40 lg:bottom-24 flex items-center gap-3 pl-4 pr-2 py-2.5 rounded-full bg-[#2c2a26]/88 glass-pill text-[#f6f2eb] no-print max-w-[calc(100vw-2rem)]">
          <span className="text-sm truncate">{(() => { const usd = cart.reduce((a,i)=>{const c=CURATED_PRODUCTS.find((x)=>x.code===i.code);return a+(c?c.priceUsd:usdInt(parseCnyPrice(i.price)))*i.qty;},0); const gap = Math.max(0, shipThreshold - (market === 'CN' ? cartTotal : usd)); return lang==='en' ? `Added (${cartCount})${gap > 0 ? ` · ${shipSym}${gap % 1 ? gap.toFixed(2) : gap} away from free shipping` : ' · Free shipping unlocked'}` : `已加入（共 ${cartCount} 件）${gap > 0 ? ` · 再加 ${shipSym}${gap % 1 ? gap.toFixed(2) : gap} 免邮` : ' · 已免邮'}`; })()}</span>
          <button
            onClick={() => { setCartToast(false); setCartAutoCheckout(true); setCartOpen(true); }}
            className="px-4 min-h-[44px] rounded-full bg-[#D75437] text-white text-sm font-bold hover:bg-[#c4452a] transition-colors shrink-0"
          >
            {lang==='en'?'Checkout':'去结算'}
          </button>
          <button onClick={() => setCartToast(false)} className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-white/10 shrink-0" aria-label={lang==='en'?'Dismiss':'关闭提示'}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 购物车抽屉 */}
      {(cartOpen || directCheckoutItems) && (
      <RetryableLazy
        name="cart-drawer"
        load={loadCartDrawer}
        fallback={<CartFallback />}
        errorTitle="购物车"
        onClose={() => { setCartOpen(false); setDirectCheckoutItems(null); }}
      >
        {(CartDrawer) => (
          <CartDrawer
            open={cartOpen}
            onClose={() => { setCartOpen(false); setCartAutoCheckout(false); setDirectCheckoutItems(null); }}
            autoCheckout={cartAutoCheckout}
            wishlistCodes={wishlistCodes}
            onRemoveWishlist={removeWishlistItems}
            checkoutItems={directCheckoutItems}
          />
        )}
      </RetryableLazy>
      )}

    </div>
    </ErrorBoundary>
  );
}


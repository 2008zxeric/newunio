import React, { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, ROLE_LABELS, type PermissionAction } from '../lib/auth';
import { useAdminPreview } from './AdminPreviewContext';
import { useConfirm } from './components/ConfirmDialog';
import { lazyWithRetry } from '../lib/lazyWithRetry';
import { useAdminTheme, THEME_LABEL } from './lib/adminTheme';
// ⌘K 面板懒加载，不进后台首屏；顶栏按钮用事件唤起
const CommandPalette = lazyWithRetry(() => import('./components/CommandPalette'));
const openCommandPalette = () => window.dispatchEvent(new Event('unio:open-command-palette'));
import {
  LayoutDashboard,
  ClipboardList, Crown, Ticket,
  Package,
  Globe,
  Image,
  Images,
  Type,
  Star,
  Bookmark,
  TrendingUp,
  ToggleLeft,
  BookText,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  ExternalLink,
  LogOut,
  RefreshCw,
  Eye,
  ScrollText,
  Shield,
  MessageSquare,
  Layers,
  ArrowUp,
  Play,
  MoreHorizontal,
  Mail,
  ListTodo,
  SlidersHorizontal,
  Search,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';

// 菜单项定义 — 按工作流重排（UX-1）：工作台 / 经营 / 客户 / 内容 / 系统，每项绑定权限
const MENU_ITEMS = [
  { path: '/admin', icon: LayoutDashboard, label: '工作台', end: true, perm: 'view_dashboard' as PermissionAction },
  { type: 'divider', label: '经营' },
  { path: '/admin/orders', icon: ClipboardList, label: '订单管理', perm: 'view_products' as PermissionAction },
  { path: '/admin/products', icon: Package, label: '产品管理', perm: 'view_products' as PermissionAction },
  { path: '/admin/stock', icon: ToggleLeft, label: '库存开关', perm: 'view_products' as PermissionAction },
  { path: '/admin/inventory', icon: TrendingUp, label: '库存利润', perm: 'view_inventory' as PermissionAction },
  { path: '/admin/batches', icon: Layers, label: '批次/COA', perm: 'view_inventory' as PermissionAction },
  { type: 'divider', label: '客户' },
  { path: '/admin/distribution', icon: Crown, label: '分销双轨', perm: 'view_products' as PermissionAction },
  { path: '/admin/coupons', icon: Ticket, label: '优惠券/利润', perm: 'view_products' as PermissionAction },
  { path: '/admin/compliance', icon: Shield, label: '合规清单', perm: 'view_products' as PermissionAction },
  { path: '/admin/members', icon: Crown, label: '会员管理', perm: 'view_products' as PermissionAction },
  { path: '/admin/subscribers', icon: Mail, label: '订阅者', perm: 'view_products' as PermissionAction },
  { path: '/admin/reviews', icon: MessageSquare, label: '评价审核', perm: 'view_dashboard' as PermissionAction },
  { type: 'divider', label: '内容' },
  { path: '/admin/picks', icon: Star, label: '本月严选', perm: 'view_products' as PermissionAction },
  { path: '/admin/banners', icon: Image, label: '海报管理', perm: 'view_banners' as PermissionAction },
  { path: '/admin/texts', icon: Type, label: '文字管理', perm: 'view_texts' as PermissionAction },
  { path: '/admin/recommends', icon: Bookmark, label: '首页推荐', perm: 'view_recommends' as PermissionAction },
  { path: '/admin/images', icon: Images, label: '图片库', perm: 'view_images' as PermissionAction },
  { path: '/admin/series', icon: Layers, label: '系列管理', perm: 'view_series' as PermissionAction },
  { path: '/admin/welcome-video', icon: Play, label: '欢迎视频', perm: 'view_banners' as PermissionAction },
  { path: '/admin/countries', icon: Globe, label: '国家管理', perm: 'view_countries' as PermissionAction },
  { type: 'divider', label: '系统' },
  { path: '/admin/console', icon: SlidersHorizontal, label: '高级配置台', perm: 'view_products' as PermissionAction },
  { path: '/admin/dicts', icon: BookText, label: '字典管理', perm: 'view_dicts' as PermissionAction },
  { path: '/admin/audit-logs', icon: ScrollText, label: '操作日志', perm: 'view_dashboard' as PermissionAction, adminOnly: true },
  { path: '/admin/users', icon: Users, label: '权限管理', perm: 'view_users' as PermissionAction },
  { path: '/admin/settings', icon: Settings, label: '系统设置', perm: 'view_settings' as PermissionAction },
];

// 页面标题映射
const PAGE_TITLES: Record<string, string> = {
  '/admin': '仪表盘',
  '/admin/products': '产品管理',
  '/admin/picks': '本月严选',
  '/admin/orders': '订单管理',
  '/admin/members': '会员管理',
  '/admin/distribution': '分销双轨',
  '/admin/coupons': '优惠券 / 单单利润',
  '/admin/compliance': '合规清单 / 支付通道',
  '/admin/stock': '库存开关',
  '/admin/subscribers': '订阅者名单',
  '/admin/countries': '国家管理',
  '/admin/banners': '海报管理',
  '/admin/texts': '文字管理',
  '/admin/recommends': '首页推荐',
  '/admin/inventory': '库存利润',
  '/admin/batches': '批次 / COA / MSDS',
  '/admin/reviews': '评价审核',
  '/admin/console': '高级配置台',
  '/admin/images': '图片库',
  '/admin/series': '系列管理',
  '/admin/welcome-video': '欢迎视频',
  '/admin/dicts': '字典管理',
  '/admin/users': '权限管理',
  '/admin/settings': '系统设置',
  '/admin/audit-logs': '操作日志',
};

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, hasPermission, logout } = useAuth();
  const { previewUrl } = useAdminPreview();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const confirmDialog = useConfirm();
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [showMoreDrawer, setShowMoreDrawer] = useState(false);
  const { mode: themeMode, dark: themeDark, cycle: cycleTheme } = useAdminTheme();

  // 后台关全站噪点层（UX-1，CSS 见 index.css body.admin-route::after）
  React.useEffect(() => {
    document.body.classList.add('admin-route');
    return () => document.body.classList.remove('admin-route');
  }, []);

  // 监听滚动显示回到顶部按钮
  React.useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isActive = (path: string, end?: boolean) =>
    end ? location.pathname === path : location.pathname.startsWith(path);

  const currentTitle = PAGE_TITLES[location.pathname] || '后台管理';

  const handleLogout = async () => {
    const ok = await confirmDialog({
      title: '确认退出登录？',
      description: '退出后需重新输入密码才能进入后台。',
      confirmLabel: '退出',
      tone: 'danger',
    });
    if (!ok) return;
    logout();
    navigate('/admin/login', { replace: true });
  };

  const handleRefresh = () => {
    window.location.reload();
  };

  // 按权限过滤菜单
  const filteredMenuItems = MENU_ITEMS.filter(item => {
    if ('type' in item && item.type === 'divider') return true;
    if ('perm' in item) return hasPermission(item.perm);
    return true;
  });

  const roleInfo = user ? ROLE_LABELS[user.role] : null;

  return (
    <div className={`admin-app min-h-screen bg-cream flex ${themeDark ? 'admin-dark' : ''}`} data-admin-theme={themeMode}>
      {/* 移动端遮罩 */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* 侧边栏 */}
      <aside className={`
        fixed lg:sticky top-0 left-0 z-50 h-screen
        bg-ink border-r border-gold-soft/15
        flex flex-col transition-all duration-300 ease-in-out shadow-xl shadow-black/20
        ${collapsed ? 'w-[72px]' : 'w-[260px]'}
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Logo 区域 */}
        <div className="h-16 flex items-center gap-3 px-4 border-b border-gold-soft/10">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-gold-soft/25 to-gold-soft/10 flex items-center justify-center flex-shrink-0 overflow-hidden ring-1 ring-gold-soft/25">
              <img src="/logo.svg" alt="UNIO" className="w-full h-full object-contain" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <h1 className="text-sm font-bold text-white truncate">UNIO AROMA</h1>
                <p className="text-[11px] text-gold-soft/60 font-medium tracking-wider uppercase">CMS 管理系统</p>
              </div>
            )}
          </div>

          {/* 移动端关闭按钮 */}
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 text-gold-soft/70 hover:text-white transition-colors" aria-label="关闭菜单"
          >
            <X size={18} />
          </button>
        </div>

        {/* 导航菜单 */}
        <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1 scrollbar-thin">
          {filteredMenuItems.map((item, idx) => {
            if ('type' in item && item.type === 'divider') {
              if (collapsed) return <div key={idx} className="my-2 border-t border-gold-soft/10" />;
              return (
                <div key={idx} className="px-3 pt-4 pb-1">
                  <span className="text-[11px] font-bold text-gold-soft/60 tracking-widest uppercase">
                    {item.label}
                  </span>
                </div>
              );
            }

            const Icon = ('icon' in item) ? item.icon : null;
            const path = 'path' in item ? item.path : '';
            const isEnd = 'end' in item ? item.end : false;
            const active = isActive(path || '', isEnd);

            return (
              <Link
                key={idx}
                to={path || ''}
                onClick={() => setMobileOpen(false)}
                className={`
                  admin-nav-link flex items-center gap-3 px-3 py-2.5 rounded-control transition-colors duration-200 group relative ${active ? 'is-active' : ''}
                  ${active
                    ? 'bg-ink-soft text-cream font-semibold'
                    : 'text-cream/65 hover:text-cream hover:bg-gold-soft/10'
                  }
                `}
              >
                {Icon && (
                  <Icon size={20} className={`flex-shrink-0 transition-colors duration-300 ${active ? 'text-gold' : 'text-gold-soft/60 group-hover:text-gold-soft'}`} />
                )}
                {!collapsed && 'label' in item && (
                  <span className="text-[15px] truncate">{item.label}</span>
                )}
                <div aria-hidden="true" className={`admin-nav-indicator ${active ? 'is-active' : ''} absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 bg-gold rounded-r-full`} />
              </Link>
            );
          })}
        </nav>

        {/* 底部操作区 */}
        <div className="p-3 border-t border-gold-soft/10 space-y-1">
          {/* 预览 */}
          <a
            href={previewUrl || 'https://unioaroma.com/'}
            target="_blank"
            rel="noopener noreferrer"
            title={previewUrl ? '当前编辑项前台页' : '前台首页'}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-gold-soft/70 hover:text-gold-soft hover:bg-gold-soft/10 transition-colors duration-300 ${collapsed ? 'justify-center' : ''}`}
          >
            <ExternalLink size={15} className="flex-shrink-0" />
            {!collapsed && <span>{previewUrl ? '前台页' : '前台首页'}</span>}
          </a>

          {/* 退出登录 */}
          <button
            onClick={handleLogout}
            title="退出登录"
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-cream/60 hover:text-cream hover:bg-bad/20 transition-colors duration-300 w-full ${collapsed ? 'justify-center' : ''}`}
          >
            <LogOut size={15} className="flex-shrink-0" />
            {!collapsed && <span>退出登录</span>}
          </button>

          {/* 折叠按钮 */}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex items-center justify-center w-full p-2 rounded-control text-cream/60 hover:text-white hover:bg-white/10 transition-colors" aria-label={collapsed ? '展开侧栏' : '折叠侧栏'}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>
      </aside>

      {/* 主内容区 */}
      <div className="flex-1 min-w-0 min-h-screen flex flex-col transition-all duration-300 ease-in-out">
        {/* 顶部栏 */}
        <header className="sticky top-0 z-30 h-16 bg-cream/95 backdrop-blur border-b border-line flex items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-3">
            {/* 移动端菜单按钮 */}
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 text-muted hover:text-ink rounded-control hover:bg-ink/5 transition-colors" aria-label="打开菜单"
            >
              <Menu size={20} />
            </button>

            {/* 面包屑 */}
            <div className="flex items-center gap-2 text-lg">
              <Link
                to="/admin"
                className="text-muted hover:text-gold transition-colors hidden sm:inline"
              >
                管理系统
              </Link>
              <ChevronRight size={14} className="text-muted/50 hidden sm:inline" />
              <span className="font-semibold text-ink">{currentTitle}</span>
            </div>
          </div>

          {/* 右侧操作区 */}
          <div className="flex items-center gap-2">
            {/* ⌘K 全局搜索（移动端图标入口） */}
            <button
              onClick={openCommandPalette}
              title="全局搜索（⌘K）"
              aria-label="全局搜索"
              className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-control text-sm text-muted border border-line hover:border-gold hover:text-ink hover:bg-paper transition-colors"
            >
              <Search size={14} />
              <span className="hidden md:inline">搜索商品/订单</span>
              <kbd className="hidden md:inline text-[10px] px-1 py-0.5 rounded border border-line">⌘K</kbd>
            </button>
            {/* 暗色模式：跟随系统→浅色→深色循环（UX-6，持久化） */}
            <button
              onClick={cycleTheme}
              title={`外观：${THEME_LABEL[themeMode]}（点击切换）`}
              aria-label={`外观：${THEME_LABEL[themeMode]}，点击切换`}
              className="p-2 rounded-control text-muted hover:text-ink hover:bg-ink/5 transition-colors"
            >
              {themeMode === 'system' ? <Monitor size={16} /> : themeMode === 'light' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            {/* 刷新 */}
            <button
              onClick={handleRefresh}
              title="刷新页面"
              className="p-2 rounded-control text-muted hover:text-ink hover:bg-ink/5 transition-colors" aria-label="刷新页面"
            >
              <RefreshCw size={16} />
            </button>

            {/* 前台页 */}
            <a
              href={previewUrl || 'https://unioaroma.com/'}
              target="_blank"
              rel="noopener noreferrer"
              title={previewUrl ? '当前编辑项前台页' : '前台首页'}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-control text-sm text-muted border border-line hover:border-gold hover:text-ink hover:bg-paper transition-colors"
            >
              <Eye size={13} />
              <span>{previewUrl ? '前台页' : '前台首页'}</span>
            </a>

            {/* 管理员信息 */}
            <button
              onClick={handleLogout}
              title="退出登录"
              className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full border border-line hover:border-gold hover:bg-paper transition-colors group"
            >
              {roleInfo && (
                <div className="w-6 h-6 rounded-full flex items-center justify-center" style={{ backgroundColor: roleInfo.color + '20' }}>
                  <Shield size={12} style={{ color: roleInfo.color }} />
                </div>
              )}
              <span className="text-sm font-medium text-inktext hidden sm:inline max-w-[100px] truncate">
                {user?.display_name || user?.username || '?'}
              </span>
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full hidden sm:inline" style={{ color: roleInfo?.color, backgroundColor: roleInfo?.color + '15' }}>
                {roleInfo?.label}
              </span>
              <span className="text-[11px] text-muted group-hover:text-bad transition-colors hidden md:inline">退出</span>
            </button>
          </div>
        </header>

        {/* 内容区域 — 桌面页边距 24px；移动端底部留白避开底栏 */}
        <main key={location.pathname} className="flex-1 min-w-0 p-3.5 sm:p-5 lg:p-6 overflow-y-auto overflow-x-clip pb-20 lg:pb-6 admin-page-enter">
          <Outlet />
        </main>
      </div>

      {/* ====== 移动端底部导航（UX-1：工作台/订单/商品/待办/更多） ====== */}
      <div className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-cream/95 backdrop-blur border-t border-line shadow-card" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="flex items-center justify-around h-14 px-1">
          {[
            { to: '/admin', icon: LayoutDashboard, label: '工作台', active: location.pathname === '/admin' && !location.search.includes('focus=todo') },
            { to: '/admin/orders', icon: ClipboardList, label: '订单', active: location.pathname.startsWith('/admin/orders') },
            { to: '/admin/products', icon: Package, label: '商品', active: location.pathname.startsWith('/admin/products') },
            { to: '/admin?focus=todo', icon: ListTodo, label: '待办', active: location.pathname === '/admin' && location.search.includes('focus=todo') },
          ].map(item => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setShowMoreDrawer(false)}
                aria-label={item.label}
                className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-control transition-colors min-w-0 ${
                  item.active ? 'text-gold' : 'text-muted'
                }`}
              >
                <Icon size={20} />
                <span className="text-[10px] font-medium">{item.label}</span>
              </Link>
            );
          })}
          <button
            onClick={() => setShowMoreDrawer(!showMoreDrawer)}
            aria-label="更多功能"
            className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-control transition-colors min-w-0 ${
              showMoreDrawer ? 'text-gold' : 'text-muted'
            }`}
          >
            <MoreHorizontal size={20} />
            <span className="text-[10px] font-medium">更多</span>
          </button>
        </div>
      </div>

      {/* ====== 更多抽屉面板（从底部滑出） ====== */}
      {showMoreDrawer && (
        <>
          {/* 遮罩 */}
          <div
            className="fixed inset-0 z-30 lg:hidden bg-black/30 backdrop-blur-sm"
            onClick={() => setShowMoreDrawer(false)}
          />
          {/* 抽屉内容 */}
          <div
            className="fixed bottom-0 left-0 right-0 z-35 lg:hidden bg-paper rounded-t-card shadow-dialog max-h-[60vh] overflow-y-auto animate-slide-up border-t border-line"
            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 56px)' }}
          >
            {/* 拖拽指示条 */}
            <div className="flex justify-center pt-2 pb-1">
              <div className="w-10 h-1 rounded-full bg-line" />
            </div>
            <div className="px-4 pt-2 pb-4">
              <h3 className="text-xs font-bold text-muted uppercase tracking-widest mb-3 px-1">全部功能</h3>
              <div className="grid grid-cols-3 gap-2">
                {filteredMenuItems.map((item, idx) => {
                  if ('type' in item && item.type === 'divider') return null;
                  const Icon = ('icon' in item) ? item.icon : null;
                  const path = 'path' in item ? item.path : '';
                  const label = 'label' in item ? item.label : '';
                  const isEnd = 'end' in item ? item.end : false;
                  const active = isActive(path || '', isEnd);
                  if (!path) return null;

                  return (
                    <Link
                      key={idx}
                      to={path}
                      onClick={() => setShowMoreDrawer(false)}
                      className={`flex flex-col items-center gap-1.5 p-3 rounded-card transition-colors ${
                        active
                          ? 'bg-ink/5 text-gold'
                          : 'text-muted hover:bg-cream'
                      }`}
                    >
                      {Icon && <Icon size={22} />}
                      <span className="text-[10px] font-medium text-center leading-tight">{label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}

      <React.Suspense fallback={null}>
        <CommandPalette pages={filteredMenuItems.flatMap(item =>
        'path' in item && item.path && 'label' in item && item.label
          ? [{ path: item.path, label: item.label }]
          : []
        )} />
      </React.Suspense>

      {/* ====== 回到顶部按钮（桌面端） ====== */}
      {showScrollTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="hidden lg:flex fixed right-4 bottom-6 z-40 w-10 h-10 rounded-full bg-paper border border-line shadow-card items-center justify-center text-muted hover:text-gold hover:border-gold transition-colors" aria-label="回到顶部"
          title="回到顶部"
        >
          <ArrowUp size={18} />
        </button>
      )}
    </div>
  );
}

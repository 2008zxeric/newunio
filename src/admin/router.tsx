import React, { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

import AdminLayout from './AdminLayout';
import AdminGuard from './AdminGuard';
import AdminLogin from './pages/AdminLogin';
import { OrderManagement } from '../components/OrderManagement';
import { MemberManagement } from '../components/MemberManagement';
import { AuthProvider } from '../lib/auth';
import { PermissionGuard } from './components/PermissionGuard';
import { AdminPreviewProvider } from './AdminPreviewContext';
import { ToastProvider } from './components/Toast';
import { ConfirmProvider } from './components/ConfirmDialog';
import { PageSkeleton } from './components/Skeleton';
import { lazyWithRetry } from '../lib/lazyWithRetry';

// ===== 懒加载所有后台页面 — 大幅减少初始 bundle 大小 =====
const loadDashboard = () => import('./pages/Dashboard');
const Dashboard = lazyWithRetry(loadDashboard);
const AdminProducts = lazyWithRetry(() => import('./pages/ProductList'));
const ProductWizard = lazyWithRetry(() => import('./pages/ProductWizard'));
const AdminCountries = lazyWithRetry(() => import('./pages/CountryList'));
const AdminBanners = lazyWithRetry(() => import('./pages/BannerList'));
const AdminInventory = lazyWithRetry(() => import('./pages/InventoryManage'));
const AuditLogPage = lazyWithRetry(() => import('./pages/AuditLogPage'));
const ReviewManage = lazyWithRetry(() => import('./pages/ReviewManage'));
const ProfessionalConfig = lazyWithRetry(() => import('./pages/ProfessionalConfig'));
const ImageLibrary = lazyWithRetry(() => import('./pages/ImageLibrary'));
const SeriesManagement = lazyWithRetry(() => import('./pages/SeriesManagement'));
const WelcomeVideo = lazyWithRetry(() => import('./pages/WelcomeVideo'));
const PicksPage = lazyWithRetry(() => import('./pages/PicksPage'));
const StockPage = lazyWithRetry(() => import('./pages/StockPage'));
const SubscribersPage = lazyWithRetry(() => import('./pages/SubscribersPage'));
const DistributionManage = lazyWithRetry(() => import('./pages/DistributionManage'));
const BatchManage = lazyWithRetry(() => import('./pages/BatchManage'));
const CouponManage = lazyWithRetry(() => import('./pages/CouponManage'));
const ComplianceManage = lazyWithRetry(() => import('./pages/ComplianceManage'));

// TextManage 导出多个命名组件 → 用 .then() 转为 default
const AdminTexts = lazyWithRetry(() => import('./pages/TextManage').then(m => ({ default: m.AdminTexts })));
const AdminRecommends = lazyWithRetry(() => import('./pages/TextManage').then(m => ({ default: m.AdminRecommends })));

// DictManage 导出多个命名组件 → 用 .then() 转为 default
const AdminDicts = lazyWithRetry(() => import('./pages/DictManage').then(m => ({ default: m.AdminDicts })));
const AdminUsers = lazyWithRetry(() => import('./pages/DictManage').then(m => ({ default: m.AdminUsers })));
const AdminSettings = lazyWithRetry(() => import('./pages/DictManage').then(m => ({ default: m.AdminSettings })));

// 加载占位 — 骨架屏，比纯 spinner 更有质感
function PageLoader() {
  return <PageSkeleton type="table" />;
}

export default function AdminRouter() {
  return (
    <AuthProvider>
      <Routes>
        {/* 登录页 — 不需要权限，不需要懒加载（单独页面） */}
        <Route path="/admin/login" element={<AdminLogin />} />

        {/* 后台主区 — 需要登录 */}
        <Route
          path="/admin"
          element={
            <AdminGuard>
              <AdminPreviewProvider>
                <ToastProvider>
                  <ConfirmProvider>
                    <AdminLayout />
                  </ConfirmProvider>
                </ToastProvider>
              </AdminPreviewProvider>
            </AdminGuard>
          }
        >
          <Route index element={<Suspense fallback={<PageLoader />}><Dashboard /></Suspense>} />
          <Route path="products" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_products"><AdminProducts /></PermissionGuard></Suspense>} />
          <Route path="products/wizard" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="edit_products"><ProductWizard /></PermissionGuard></Suspense>} />
          <Route path="orders" element={<PermissionGuard action="view_products"><OrderManagement /></PermissionGuard>} />
          <Route path="picks" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_products"><PicksPage /></PermissionGuard></Suspense>} />
          <Route path="distribution" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_products"><DistributionManage /></PermissionGuard></Suspense>} />
          <Route path="coupons" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_products"><CouponManage /></PermissionGuard></Suspense>} />
          <Route path="compliance" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_products"><ComplianceManage /></PermissionGuard></Suspense>} />
          <Route path="members" element={<PermissionGuard action="view_products"><MemberManagement /></PermissionGuard>} />
          <Route path="stock" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_products"><StockPage /></PermissionGuard></Suspense>} />
          <Route path="subscribers" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_products"><SubscribersPage /></PermissionGuard></Suspense>} />
          <Route path="countries" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_countries"><AdminCountries /></PermissionGuard></Suspense>} />
          <Route path="banners" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_banners"><AdminBanners /></PermissionGuard></Suspense>} />
          <Route path="texts" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_texts"><AdminTexts /></PermissionGuard></Suspense>} />
          <Route path="recommends" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_recommends"><AdminRecommends /></PermissionGuard></Suspense>} />
          <Route path="batches" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_inventory"><BatchManage /></PermissionGuard></Suspense>} />
          <Route path="inventory" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_inventory"><AdminInventory /></PermissionGuard></Suspense>} />
          <Route path="dicts" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_dicts"><AdminDicts /></PermissionGuard></Suspense>} />
          <Route path="audit-logs" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_dashboard"><AuditLogPage /></PermissionGuard></Suspense>} />
          <Route path="reviews" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_dashboard"><ReviewManage /></PermissionGuard></Suspense>} />
          <Route path="console" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_products"><ProfessionalConfig /></PermissionGuard></Suspense>} />
          <Route path="images" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_images"><ImageLibrary /></PermissionGuard></Suspense>} />
          <Route path="series" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_series"><SeriesManagement /></PermissionGuard></Suspense>} />
          <Route path="welcome-video" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_banners"><WelcomeVideo /></PermissionGuard></Suspense>} />
          <Route path="users" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_users"><AdminUsers /></PermissionGuard></Suspense>} />
          <Route path="settings" element={<Suspense fallback={<PageLoader />}><PermissionGuard action="view_settings"><AdminSettings /></PermissionGuard></Suspense>} />
        </Route>

        {/* 未匹配 → 首页 */}
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AuthProvider>
  );
}

import React, { useState, useEffect } from 'react';
import { printElementAsPNG } from '../utils/printExport';
import { getPrimaryUsage } from '../utils/productUsage';
import { motion } from 'motion/react';
import { 
  User, 
  Heart, CheckCircle2, 
  ShoppingBag, 
  ShieldCheck, 
  FileText, 
  Sparkles, 
  Edit3, 
  Check, 
  Clock, 
  MapPin, 
  Phone, 
  Mail, 
  ChevronRight, 
  Package, 
  Award,
  Calendar,
  AlertCircle,
  Bookmark,
  Trash2,
  Printer,
  Copy,
  X,
  Feather
} from 'lucide-react';
import { UnioLogo } from './UnioLogo';
import { ProductItem } from '../types';
import { fetchProductsFromSupabase } from '../data/siteDataService';
import { useWishlist } from '../hooks/useWishlist';
import { useSavedFormulas } from '../hooks/useSavedFormulas';
import { FormulaSynergyPredictor } from './FormulaSynergyPredictor';

import { useCart } from '../context/CartContext';

// 订单状态标签映射
const STATUS_LABEL: Record<string, [string, string]> = {
  pending: ['待处理', 'bg-amber-100 text-amber-700'],
  paid: ['已核销', 'bg-sky-100 text-sky-700'],
  prepared: ['待配货', 'bg-violet-100 text-violet-700'],
  shipped: ['已发货', 'bg-blue-100 text-blue-700'],
  delivered: ['已收货', 'bg-emerald-100 text-emerald-800'],
  cancelled: ['已取消', 'bg-red-100 text-red-600'],
};
const STATUS_EN: Record<string, string> = { pending: 'Pending', paid: 'Paid', prepared: 'Preparing', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };
import { useSettings } from '../context/SettingsContext';
import { AuthPanel } from './AuthPanel';
import { MemberDashboard } from './MemberDashboard';
import { useMemberData } from '../hooks/useMemberData';
import { MEMBER_LEVELS } from '../types';
import { useLang, t } from '../lib/useLang';

interface UserProfileViewProps {
  onSelectProduct: (product: ProductItem) => void;
  onNavigateTab: (tab: string) => void;
  onOpenCart?: () => void;
  onDirectCheckout?: (items: any[]) => void;
}

export interface UserHealthProfile {
  name: string;
  phone: string;
  email: string;
  vipTier: string;
  preferredNotes: string[];
  ageGroup: string;
  gender: string;
  sleepQuality: string;
  stressLevel: string;
  skinType: string;
  contraindications: string[];
  shippingAddress: string;
}

const EMPTY_PROFILE: UserHealthProfile = {
  name: '访客',
  phone: '',
  email: '',
  vipTier: 'UNIO 会员',
  preferredNotes: [],
  ageGroup: '',
  gender: '',
  sleepQuality: '',
  stressLevel: '',
  skinType: '',
  contraindications: [],
  shippingAddress: '',
};

export const UserProfileView: React.FC<UserProfileViewProps> = ({ onSelectProduct, onNavigateTab, onOpenCart, onDirectCheckout }) => {
  const lang = useLang();
    const [catalogProducts, setCatalogProducts] = useState<ProductItem[]>([]);

  // Load real products
  useEffect(() => {
    let mounted = true;
    fetchProductsFromSupabase().then((products) => {
      if (mounted) setCatalogProducts(products);
    });
    return () => { mounted = false; };
  }, []);

const [profile, setProfile] = useState<UserHealthProfile>(() => {
    // 未登录：只读取本机保存的个人档案；旧版本写入的演示档案一律丢弃，避免未登录时展示他人示例个人信息
    try {
      const saved = localStorage.getItem('unio_user_profile');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.name !== '宋元静' && parsed.email !== 'song.yj@unioaroma.com') {
          return parsed;
        }
      }
    } catch (e) { /* 忽略损坏数据 */ }
    return EMPTY_PROFILE;
  });
  // 登录账号切换时：加载该账号自己的资料（按 user_id 分键——不同邮箱各自独立）
  const [authUser, setAuthUser] = useState<any>(null);
  useEffect(() => {
    if (!authUser) return;
    const key = `unio_user_profile_${authUser.id}`;
    const saved = localStorage.getItem(key);
    if (saved) {
      try { setProfile(JSON.parse(saved)); return; } catch (e) { /* 忽略损坏数据 */ }
    }
    // 该账号无档案 → 用登录邮箱前缀作名字的空白档案（不带任何示例健康信息）
    setProfile({
      ...EMPTY_PROFILE,
      name: (authUser.email || 'UNIO 会员').split('@')[0],
      email: authUser.email || '',
      vipTier: 'UNIO 会员',
      phone: '',
      shippingAddress: '',
    });
  }, [authUser]);

  const [activeSubTab, setActiveSubTab] = useState<'archive' | 'orders' | 'formulations' | 'wishlist'>('archive');
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<UserHealthProfile>(profile);

  const { wishlistCodes, toggleWishlist, isWishlisted, removeWishlistItems } = useWishlist();
  const { orders, addToCart, submitOrder } = useCart();
  const { memberData } = useMemberData();
  const { offlineLocations } = useSettings();
  const [selectedWish, setSelectedWish] = useState<string[]>([]);
  const [mergeMsg, setMergeMsg] = useState<string | null>(null);
  const [directCheckoutItems, setDirectCheckoutItems] = useState<any[] | null>(null);
  // 参考代码：心愿单确认提交状态
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [lastSubmittedCodes, setLastSubmittedCodes] = useState<string[]>([]);
  const [submitWechatId, setSubmitWechatId] = useState('');
  const [showService, setShowService] = useState(false);
  const [showLocations, setShowLocations] = useState(false);
  const { savedFormulas, removeFormula } = useSavedFormulas();
  const [selectedCardPrescription, setSelectedCardPrescription] = useState<any | null>(null);
  const [expandedFormulas, setExpandedFormulas] = useState(false);

  const wishlistedProducts = catalogProducts.filter((p) => wishlistCodes.includes(p.code));

  useEffect(() => {
    const key = authUser ? `unio_user_profile_${authUser.id}` : 'unio_user_profile';
    localStorage.setItem(key, JSON.stringify(profile));
  }, [profile, authUser]);

  const copyToClipboard = (text: string) => {
    try {
      navigator.clipboard.writeText(text);
    } catch (e) {
      console.error('copy failed', e);
    }
  };

  // 参考代码：心愿单确认提交（直接提交所选产品，不经购物车）
  const submitSelectedOrders = () => {
    const selectedItems = wishlistedProducts
      .filter((p) => selectedWish.includes(p.code))
      .map((p) => ({
        code: p.code,
        cn: p.cn,
        en: p.en,
        price: p.prices[0] || '¥0',
        qty: 1,
        image: p.image,
      }));
    if (selectedItems.length === 0) return;
    // 会员折扣：取当前等级 discount（管理员指定/积分自动——统一由 useMemberData 计算）
    const currentLevel = MEMBER_LEVELS.find((l) => l.key === memberData.levelKey) || MEMBER_LEVELS[0];
    const order = submitOrder(submitWechatId.trim() || t(lang, '未填写', 'Not provided'), selectedItems, undefined, currentLevel.discount);
    if (order) {
      setLastSubmittedCodes(selectedWish);
      setSelectedWish([]);
      setSubmitWechatId('');
      setIsSubmitted(true);
      setIsModalOpen(false);
    }
  };

  const handleSaveProfile = () => {
    setProfile(editForm);
    setIsEditing(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-8">
      
      {/* Profile Header Banner */}
      <div className="relative rounded-3xl overflow-hidden bg-[#2c2a26] text-[#f6f2eb] p-6 md:p-10 border border-[#d2c4ad]/30 shadow-2xl">
        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none hidden md:block">
          <UnioLogo size={180} color="#d2c4ad" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-5">
            <div className="w-20 h-20 rounded-full bg-gradient-to-b from-[#1a241e] to-black border-2 border-[#d2c4ad] flex items-center justify-center p-1 shadow-xl relative">
              <span className="font-serif text-3xl font-normal text-[#d2c4ad]">
                {(profile.name === '访客' ? t(lang, '访', 'G') : profile.name).slice(0, 1)}
              </span>
              <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#d2c4ad] text-[#2c2a26] flex items-center justify-center text-[10px] font-bold">
                <Award className="w-3.5 h-3.5" />
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-2xl md:text-3xl text-white font-medium">
                  {profile.name === '访客' ? t(lang, '访客', 'Guest') : profile.name}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-[#d2c4ad]/20 border border-[#d2c4ad]/40 text-[#d2c4ad] text-[11px] font-mono">
                  {profile.vipTier === 'UNIO 会员' ? t(lang, 'UNIO 会员', 'UNIO Member') : profile.vipTier}
                </span>
              </div>
              <p className="text-xs text-[#b4aca2] flex items-center gap-3">
                <span className="flex items-center gap-1"><Phone className="w-3 h-3 text-[#d2c4ad]" /> {profile.phone}</span>
                <span className="flex items-center gap-1"><Mail className="w-3 h-3 text-[#d2c4ad]" /> {profile.email}</span>
              </p>
              <div className="pt-1 flex flex-wrap gap-1.5 text-[10px] text-[#d2c4ad]">
                <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10">{t(lang, '喜爱香调', 'Favorite notes')}: {profile.preferredNotes.join(' / ')}</span>
              </div>
            </div>
          </div>

          <button
            onClick={() => setIsEditing(true)}
            className="px-5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-[#f6f2eb] hover:bg-[#d2c4ad] hover:text-[#2c2a26] transition-all text-xs flex items-center gap-2 font-serif"
          >
            <Edit3 className="w-4 h-4" />
            <span>{t(lang, '编辑个人基础资料', 'Edit profile')}</span>
          </button>
        </div>
      </div>

      {/* 用户登录面板（Supabase Auth——订单绑定账号跨设备同步） */}
      <div className="mt-4">
        <AuthPanel onUserChange={setAuthUser} />
      </div>

      {/* 会员仪表盘（等级 + 积分进度 + 折扣权益） */}
      <div className="mt-4">
        <MemberDashboard />
      </div>

      {/* 尊享礼遇卡片（当前等级专属权益：折扣 + 每月香氛样册） */}
      <div className="mt-4 bg-white rounded-3xl border border-[#C5B49A]/20 p-6 space-y-4 shadow-sm">
        <h3 className="font-serif font-bold text-base text-[#2D2D2A]">{t(lang, '尊享礼遇', 'Member benefits')}</h3>
        <div className="space-y-2 text-xs text-[#8C7E6A]">
          <p>{t(lang, '当前等级', 'Current tier')}: <span className="font-bold text-[#704B14]">{lang === 'en' ? memberData.level.name : lang === 'zh' ? memberData.level.cn : `${memberData.level.cn} (${memberData.level.name})`}</span></p>
          <p>{t(lang, '专属折扣', 'Member discount')}: <span className="font-bold text-[#704B14]">{memberData.level.discount < 1 ? t(lang, `${(memberData.level.discount * 100).toFixed(0)} 折`, `${Math.round((1 - memberData.level.discount) * 100)}% off`) : t(lang, '无折扣（基础权益）', 'No discount yet (base benefits)')}</span></p>
          <p>{t(lang, '每月专属香氛样册', 'Monthly scent samples')}: <span className="font-bold text-[#704B14]">{memberData.level.samplesCount} {t(lang, '份', 'sets')}</span></p>
          {memberData.isOverride && <p className="text-[10px] text-[#D75437]">{t(lang, '（管理员指定等级）', '(Tier set by our team)')}</p>}
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-[#2D2D2A]/10 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveSubTab('archive')}
          className={`px-5 py-2.5 rounded-2xl text-xs font-serif transition-all flex items-center gap-2 ${
            activeSubTab === 'archive'
              ? 'bg-[#2D2D2A] text-[#f6f2eb] font-bold shadow-md'
              : 'bg-[#EFEDE7] text-[#2D2D2A]/70 hover:bg-[#DED9D2]'
          }`}
        >
          <Heart className="w-4 h-4 text-[#d2c4ad]" />
          <span>{t(lang, '我的健康与香气档案', 'My wellness & scent profile')}</span>
        </button>

        <button
          onClick={() => setActiveSubTab('formulations')}
          className={`px-5 py-2.5 rounded-2xl text-xs font-serif transition-all flex items-center gap-2 ${
            activeSubTab === 'formulations'
              ? 'bg-[#2D2D2A] text-[#f6f2eb] font-bold shadow-md'
              : 'bg-[#EFEDE7] text-[#2D2D2A]/70 hover:bg-[#DED9D2]'
          }`}
        >
          <Sparkles className="w-4 h-4 text-[#d2c4ad]" />
          <span>{t(lang, '香气档案与处方记录', 'Scent formulas')} ({savedFormulas.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('orders')}
          className={`px-5 py-2.5 rounded-2xl text-xs font-serif transition-all flex items-center gap-2 ${
            activeSubTab === 'orders'
              ? 'bg-[#2D2D2A] text-[#f6f2eb] font-bold shadow-md'
              : 'bg-[#EFEDE7] text-[#2D2D2A]/70 hover:bg-[#DED9D2]'
          }`}
        >
          <ShoppingBag className="w-4 h-4 text-[#d2c4ad]" />
          <span>{t(lang, '我的订单历史', 'Order history')} ({orders.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('wishlist')}
          className={`px-5 py-2.5 rounded-2xl text-xs font-serif transition-all flex items-center gap-2 ${
            activeSubTab === 'wishlist'
              ? 'bg-[#2D2D2A] text-[#f6f2eb] font-bold shadow-md'
              : 'bg-[#EFEDE7] text-[#2D2D2A]/70 hover:bg-[#DED9D2]'
          }`}
        >
          <Heart className={`w-4 h-4 ${wishlistedProducts.length > 0 ? 'text-[#A85852] fill-current' : 'text-[#d2c4ad]'}`} />
          <span>{t(lang, '我的心愿单', 'Wishlist')} ({wishlistedProducts.length})</span>
        </button>
      </div>

      {/* TAB 1: Health & Aroma Archive */}
      {activeSubTab === 'archive' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-[#2D2D2A]/10 p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-[#2D2D2A]/10 pb-3">
              <h3 className="font-serif font-bold text-base text-[#2D2D2A] flex items-center gap-2">
                <Heart className="w-4 h-4 text-[#8C7E6A]" />
                <span>{t(lang, '身心能量与睡眠特征诊断', 'Wellness & sleep profile')}</span>
              </h3>
              <span className="text-[10px] text-[#8C7E6A] font-mono">HEALTH SPECTRUM</span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-2xl bg-[#F9F7F2] border border-[#2D2D2A]/10 flex justify-between items-center">
                <span className="text-[#8C7E6A] font-serif">{t(lang, '睡眠状态评估', 'Sleep quality')}:</span>
                <span className="font-bold text-[#2D2D2A]">{profile.sleepQuality}</span>
              </div>

              <div className="p-3 rounded-2xl bg-[#F9F7F2] border border-[#2D2D2A]/10 flex justify-between items-center">
                <span className="text-[#8C7E6A] font-serif">{t(lang, '压力与肌肉紧绷度', 'Stress & muscle tension')}:</span>
                <span className="font-bold text-[#2D2D2A]">{profile.stressLevel}</span>
              </div>

              <div className="p-3 rounded-2xl bg-[#F9F7F2] border border-[#2D2D2A]/10 flex justify-between items-center">
                <span className="text-[#8C7E6A] font-serif">{t(lang, '肤质与受损敏感度', 'Skin type & sensitivity')}:</span>
                <span className="font-bold text-[#2D2D2A]">{profile.skinType}</span>
              </div>

              <div className="p-3 rounded-2xl bg-[#F9F7F2] border border-[#2D2D2A]/10 space-y-1">
                <span className="text-[#8C7E6A] font-serif block">{t(lang, '健康禁忌与避开成分', 'Cautions & ingredients to avoid')}:</span>
                <div className="flex flex-wrap gap-1.5">
                  {profile.contraindications.map((c, i) => (
                    <span key={i} className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-medium">
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-[#2D2D2A]/10 p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-[#2D2D2A]/10 pb-3">
              <h3 className="font-serif font-bold text-base text-[#2D2D2A] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#8C7E6A]" />
                <span>{t(lang, '常用收货地址与专员安排', 'Shipping address')}</span>
              </h3>
              <span className="text-[10px] text-[#8C7E6A] font-mono">DELIVERY LOGISTICS</span>
            </div>

            <div className="p-4 rounded-2xl bg-[#F9F7F2] border border-[#2D2D2A]/10 text-xs space-y-2">
              <div className="flex justify-between font-bold text-[#2D2D2A]">
                <span>{profile.name}</span>
                <span>{profile.phone}</span>
              </div>
              <p className="text-[#8C7E6A] leading-relaxed">{profile.shippingAddress}</p>
              <span className="inline-block text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-mono">
                {t(lang, '默认顺丰冷链/恒温护送', 'Temperature-controlled delivery by default')}
              </span>
            </div>

            <button
              onClick={() => onNavigateTab('ai-consult')}
              className="w-full py-3 rounded-2xl bg-[#2c2a26] text-[#d2c4ad] font-serif text-xs font-bold hover:bg-[#1a241e] transition-all flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              {t(lang, '重新开启“一人一方”问诊更新档案', 'Retake the personalized consultation')}
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: Formulations & Saved Scent Archive */}
      {activeSubTab === 'formulations' && (
        <div className="space-y-6">
          {/* Section A: Saved Solar Term Formulas */}
          {savedFormulas.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#2D2D2A]/10 pb-2">
                <h3 className="font-serif font-bold text-base text-[#1C2E20] flex items-center gap-2">
                  <Bookmark className="w-4 h-4 text-[#C58B3A]" />
                  <span>{t(lang, '二十四节气当令 · 收藏调配香气档案', 'Seasonal saved formulas')} ({savedFormulas.length})</span>
                </h3>
                <span className="text-[10px] font-mono text-[#8C7E6A]">SAVED SOLAR FORMULAS</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedFormulas.slice(0, expandedFormulas ? savedFormulas.length : 2).map((item) => (
                  <div
                    key={item.id}
                    className="bg-white rounded-3xl border border-[#C58B3A]/30 p-5 space-y-3 shadow-xs relative hover:shadow-md transition-shadow"
                  >
                    <div className="flex justify-between items-start gap-2 border-b border-[#2D2D2A]/10 pb-2.5">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-[#C58B3A]/15 text-[#704B14] border border-[#C58B3A]/30 text-[10px] font-bold">
                            🌿 {t(lang, '节气当令香方', 'Seasonal formula')}
                          </span>
                          <span className="text-[10px] text-[#8C7E6A] font-mono">{item.date}</span>
                        </div>
                        <h4 className="font-serif font-bold text-base text-[#1C2E20] mt-1">{item.title}</h4>
                      </div>
                      <button
                        onClick={() => removeFormula(item.id)}
                        className="p-1.5 rounded-full text-[#8C7E6A] hover:text-[#A85852] hover:bg-red-50 transition-colors"
                        title={t(lang, '从档案移除', 'Remove from profile')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-xs text-[#2D2D2A]/80 leading-relaxed font-sans line-clamp-2">
                      {item.concept}
                    </p>

                    <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#8C7E6A]/20 space-y-1">
                      <span className="text-[10px] font-mono text-[#8C7E6A] block font-bold">{t(lang, '【建议调配比例】', 'Suggested blend ratio')}:</span>
                      <p className="text-xs font-mono font-bold text-[#1C2E20]">{item.blendFormula}</p>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      <span className="text-[10px] font-mono text-[#8C7E6A] w-full block">{t(lang, '【推荐核心单方】', 'Recommended core oils')}:</span>
                      {item.components.map((comp, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded-md bg-[#1C2E20]/10 text-[#1C2E20] text-[10px] font-mono font-medium">
                          🌿 {comp}
                        </span>
                      ))}
                    </div>

                    <div className="flex justify-between items-center pt-2 border-t border-[#2D2D2A]/10 text-xs">
                      <span className="text-[11px] text-[#8C7E6A]">{t(lang, '推荐载体', 'Carrier')}: {item.carrier}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setSelectedCardPrescription(item)}
                          className="px-2.5 py-1 rounded-xl bg-[#FAF8F5] text-[#1C2E20] text-xs font-serif border border-[#8C7E6A]/30 hover:bg-[#8C7E6A] hover:text-white transition-all flex items-center gap-1 shadow-2xs"
                        >
                          <span>📜 {t(lang, '生成 UNIO 手记卡片 / 打印', 'Create UNIO journal card / Print')}</span>
                        </button>
                        <button
                          onClick={() => onNavigateTab('ai-consult')}
                          className="px-3 py-1.5 rounded-xl bg-[#1C2E20] text-[#E8DAC8] text-xs font-serif font-bold hover:bg-[#8C7E6A] transition-all"
                        >
                          {t(lang, '预约订制', 'Book a custom blend')} →
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {savedFormulas.length > 2 && (
                <button
                  onClick={() => setExpandedFormulas(!expandedFormulas)}
                  className="w-full mt-3 py-2 rounded-xl border border-[#2D2D2A]/10 text-xs text-[#8C7E6A] hover:border-[#d2c4ad] hover:text-[#2D2D2A] transition-all"
                >
                  {expandedFormulas ? t(lang, '收起记录', 'Show less') : `${t(lang, '查看全部历史', 'View all')} (${savedFormulas.length})`}
                </button>
              )}
            </div>
          )}

          {/* Section B: Custom Formulations History */}
          <div className="space-y-4">
            {savedFormulas.length > 0 && (
              <div className="flex items-center justify-between border-b border-[#2D2D2A]/10 pb-2">
                <h3 className="font-serif font-bold text-base text-[#1C2E20] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#8C7E6A]" />
                  <span>{t(lang, '“一人一方”高级私人处方记录', 'Personalized formula records')} ({savedFormulas.length})</span>
                </h3>
                <span className="text-[10px] font-mono text-[#8C7E6A]">CUSTOM FORMULATIONS</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Order History（CartContext 真实订单） */}
      {activeSubTab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <>
            <div className="px-4 py-6 rounded-xl bg-[#F9F7F2] border border-[#2D2D2A]/10 text-xs text-[#8C7E6A] text-center">
              {t(lang, '暂无真实订单。提交订单后此处展示真实数据。', 'No orders yet. Your orders will appear here after checkout.')}
            </div>
            </>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="bg-white rounded-3xl border border-[#2D2D2A]/10 p-6 space-y-4 shadow-sm">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-[#2D2D2A]/10 pb-3">
                  <div>
                    <span className="font-serif font-bold text-sm text-[#2D2D2A]">{t(lang, '订单号', 'Order')} {ord.id}</span>
                    <span className="block text-[11px] text-[#8C7E6A] font-mono">
                      {t(lang, '下单时间', 'Placed')}: {new Date(ord.createdAt).toLocaleString(lang === 'en' ? 'en-US' : 'zh-CN')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${STATUS_LABEL[ord.status]?.[1] || 'bg-slate-100 text-slate-600'}`}>
                      {STATUS_LABEL[ord.status] ? t(lang, STATUS_LABEL[ord.status][0], STATUS_EN[ord.status] || ord.status) : ord.status}
                    </span>
                  </div>
                </div>

                {ord.status !== 'cancelled' && (
                  <div className="flex items-center gap-1">
                    {['pending', 'paid', 'prepared', 'shipped', 'delivered'].map((st, i, arr) => {
                      const cur = arr.indexOf(ord.status);
                      const done = i <= cur;
                      return (
                        <React.Fragment key={st}>
                          <div className="flex flex-col items-center gap-1 shrink-0">
                            <span className={`w-2.5 h-2.5 rounded-full ${done ? 'bg-[#D75437]' : 'bg-[#2D2D2A]/15'}`} />
                            <span className={`text-[9px] ${done ? 'text-[#D75437] font-semibold' : 'text-[#8C7E6A]'}`}>
                              {STATUS_LABEL[st] ? t(lang, STATUS_LABEL[st][0], STATUS_EN[st] || st) : st}
                            </span>
                          </div>
                          {i < arr.length - 1 && (
                            <span className={`flex-1 h-px mb-4 ${i < cur ? 'bg-[#D75437]' : 'bg-[#2D2D2A]/15'}`} />
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}

                <div className="space-y-2">
                  {ord.items.map((it, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs p-3 rounded-2xl bg-[#F9F7F2] border border-[#2D2D2A]/10">
                      <div>
                        <span className="font-serif font-bold text-[#2D2D2A] block">{lang === 'en' ? (it.en || it.cn) : lang === 'zh' ? it.cn : `${it.cn} ${it.en || ''}`}</span>
                        <span className="text-[10px] text-[#8C7E6A] font-mono">{it.code}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-mono text-sm text-[#2D2D2A] font-bold">{it.price}</span>
                        <span className="block text-[10px] text-[#8C7E6A]">x{it.qty}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pt-2 text-xs border-t border-[#2D2D2A]/10">
                  <div className="text-[#8C7E6A] space-y-0.5">
                    <p className="flex items-center gap-1"><Package className="w-3.5 h-3.5" /> {t(lang, '微信 ID', 'Contact ID')}: {ord.wechatId}</p>
                    {ord.note && <p className="text-[10px]">{ord.note}</p>}
                    {ord.trackingNumber ? (
                      <p className="flex items-center gap-2 font-mono text-[11px]">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> {t(lang, '物流单号', 'Tracking')}: {ord.trackingNumber}
                        <a
                          href={`https://t.17track.net/zh-cn#nums=${encodeURIComponent(ord.trackingNumber)}`}
                          target="_blank" rel="noreferrer"
                          className="text-[#D75437] font-semibold hover:underline"
                        >
                          {t(lang, '查询物流', 'Track package')}
                        </a>
                      </p>
                    ) : (
                      <p className="text-[10px]">{t(lang, '物流单号：发货后在此显示，可在线跟踪（从中国发出，付款后 2–3 个工作日发货，美国约 7–12 个工作日送达）', 'Tracking will appear here after dispatch. Ships from China in 2–3 business days; US delivery in about 7–12 business days.')}</p>
                    )}
                  </div>
                  <div className="text-right font-serif">
                    <span className="text-xs text-[#8C7E6A] mr-2">{t(lang, '实付金额', 'Total paid')}:</span>
                    <span className="text-lg font-bold text-[#2D2D2A]">¥{ord.totalPrice.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: Wishlist / Saved Products */}
      {activeSubTab === 'wishlist' && (
        <div>
          {isSubmitted ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-16 bg-white rounded-3xl border border-[#2D2D2A]/10 p-8 space-y-4 shadow-sm"
            >
              <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto" />
              <p className="font-bold text-lg text-[#2D2D2A]">{t(lang, '订单已提交', 'Order submitted')}</p>
              <p className="text-sm text-gray-500">{t(lang, '请等待 UNIO 为您确认配货，我们的芳疗师会尽快与您联系。', 'UNIO will confirm your items shortly, and our aromatherapist will be in touch soon.')}</p>
              <div className="pt-4 space-y-2">
                <p className="text-xs text-[#8C7E6A]">{t(lang, '是否需要将已提交的产品从心愿单中移除？', 'Remove the submitted items from your wishlist?')}</p>
                <div className="flex gap-2">
                  <button onClick={() => setIsSubmitted(false)} className="flex-1 bg-gray-200 p-2 rounded-lg text-sm font-bold text-[#2D2D2A]">{t(lang, '保留', 'Keep them')}</button>
                  <button onClick={() => { removeWishlistItems(lastSubmittedCodes); setIsSubmitted(false); }} className="flex-1 bg-[#1C2E20] text-[#E8DAC8] p-2 rounded-lg text-sm font-bold">{t(lang, '移除', 'Remove')}</button>
                </div>
              </div>
            </motion.div>
          ) : (
          wishlistedProducts.length > 0 ? (
            <>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              {wishlistedProducts.map((product) => (
                <div
                  key={product.code}
                  onClick={() => onSelectProduct(product)}
                  className="bg-white rounded-2xl border border-[#2D2D2A]/10 p-4 space-y-3 cursor-pointer hover:shadow-lg transition-all group relative"
                >
                  <div className="h-44 rounded-xl overflow-hidden bg-gray-100 relative">
                    <img loading="lazy"
                      src={product.image}
                      alt={product.cn}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-mono backdrop-blur-md">
                      {product.series}
                    </span>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleWishlist(product.code);
                      }}
                      className="absolute bottom-2 left-2 p-1.5 rounded-full bg-[#A85852] text-white shadow-md hover:scale-110 transition-transform"
                      title={t(lang, '从心愿单移除', 'Remove from wishlist')}
                    >
                      <Heart className="w-3.5 h-3.5 fill-current" />
                    </button>

                    {/* 勾选（参考代码样式：左上角圆圈，选中 emerald） */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedWish((prev) =>
                          prev.includes(product.code) ? prev.filter((c) => c !== product.code) : [...prev, product.code]
                        );
                      }}
                      className={`absolute top-2 left-2 p-1.5 rounded-full shadow-md hover:scale-110 transition-transform ${
                        selectedWish.includes(product.code) ? 'bg-emerald-600 text-white' : 'bg-white text-gray-400'
                      }`}
                      title={t(lang, '勾选后提交订单', 'Select to order')}
                    >
                      {selectedWish.includes(product.code) ? (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12" /></svg>
                      ) : (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /></svg>
                      )}
                    </button>
                  </div>

                  <div>
                    <span className="text-[10px] text-[#8C7E6A] font-mono uppercase">{product.code}</span>
                    <h4 className="font-serif font-bold text-sm text-[#2D2D2A]">{lang === 'en' ? (product.en || product.cn) : lang === 'zh' ? product.cn : `${product.cn} ${product.en || ''}`}</h4>
                    {lang !== 'en' && <p className="text-xs text-[#8C7E6A] line-clamp-1">{product.shortDesc}</p>}
                    <p className="text-[10px] font-serif italic text-[#8C6D3F] line-clamp-1 mt-1">
                      {lang !== 'en' && <>✦ {getPrimaryUsage(product).mainSummary}</>}
                    </p>
                  </div>

                  <div className="flex justify-between items-center pt-2 border-t border-[#2D2D2A]/10">
                    <span className="font-mono text-sm font-bold text-[#2D2D2A]">{product.prices[0]}</span>
                    <span className="text-xs text-[#8C7E6A] group-hover:text-[#2D2D2A] font-medium">{t(lang, '查看档案', 'View profile')} →</span>
                  </div>
                </div>
              ))}
            </div>
              {/* 勾选合并提交操作栏 */}
              {wishlistedProducts.length > 0 && (
                <div className="sticky bottom-20 mt-6 bg-[#2c2a26]/95 backdrop-blur-md border border-[#d2c4ad]/25 rounded-2xl px-4 py-3 flex items-center justify-between shadow-2xl">
                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => {
                        setSelectedWish((prev) =>
                          prev.length === wishlistedProducts.length
                            ? []
                            : wishlistedProducts.map((p) => p.code)
                        );
                      }}
                      className="text-xs text-[#d2c4ad] hover:text-white transition-colors flex items-center gap-1.5"
                    >
                      <span className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${selectedWish.length === wishlistedProducts.length && wishlistedProducts.length > 0 ? 'bg-[#D75437] border-[#D75437] text-white' : 'border-[#d2c4ad]/40'}`}>
                        {selectedWish.length === wishlistedProducts.length && wishlistedProducts.length > 0 && (
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12" /></svg>
                        )}
                      </span>
                      {t(lang, '全选', 'Select all')}
                    </button>
                    <span className="text-xs text-[#b4aca2]">{t(lang, `已选 ${selectedWish.length} 项`, `${selectedWish.length} selected`)}</span>
                  </div>
                  <button
                    onClick={() => {
                      if (selectedWish.length === 0) return;
                      // 参考流程：打开确认提交 Modal（含完整文案 + 客服/体验店 + 微信号或电话）
                      setIsModalOpen(true);
                    }}
                    disabled={selectedWish.length === 0}
                    className="px-5 py-2 rounded-xl bg-[#1C2E20] text-[#E8DAC8] text-sm font-bold disabled:opacity-40 hover:shadow-lg transition-all"
                  >
                    {t(lang, '提交所选 UNIO 产品订单', 'Order selected UNIO items')} ({selectedWish.length})
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-16 bg-white rounded-3xl border border-[#2D2D2A]/10 p-8 space-y-4 shadow-sm">
              <div className="w-12 h-12 rounded-full bg-[#FAF8F5] border border-[#8C7E6A]/20 flex items-center justify-center mx-auto text-[#A85852]">
                <Heart className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="font-serif font-bold text-base text-[#2D2D2A]">{t(lang, '心愿单暂无收藏作品', 'Your wishlist is empty')}</h3>
                <p className="text-xs text-[#8C7E6A]">{t(lang, '在“馆藏陈列”或作品详情弹窗中点击爱心图标，即可将喜爱的香芬植萃收录于此。', 'Tap the heart on any product in the collection to save it here.')}</p>
              </div>
              <button
                onClick={() => onNavigateTab('collection')}
                className="px-6 py-2.5 rounded-full bg-[#1C2E20] text-[#E8DAC8] text-xs font-bold hover:bg-[#8C7E6A] hover:text-[#1C2E20] transition-colors shadow-xs"
              >
                {t(lang, '探索馆藏调配档案', 'Explore the collection')} →
              </button>
            </div>
          )
          )}

          {/* AI Synergy Formula Predictions for Wishlisted / User Preferences */}
          <div className="pt-4">
            <FormulaSynergyPredictor
              wishlistedProducts={wishlistedProducts}
              onSelectProduct={onSelectProduct}
            />
          </div>
        </div>
      )}

      {/* 确认提交心愿订单 Modal（参考代码设计：完整文案 + 客服/体验店 + 微信号或电话非必填） */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <h3 className="font-serif font-bold text-lg text-[#2D2D2A]">{t(lang, '确认提交心愿订单', 'Confirm your wishlist order')}</h3>
            <div className="bg-[#F9F7F2] p-4 rounded-lg border border-[#C5B49A]/30 text-xs text-gray-700 space-y-3">
              <p>{t(lang, 'UNIO 甄选高品质纯净精油，目前暂未开通线上直接支付。请提交您的心愿订单，我们将在核实配货后，由专属芳疗师联系您完成最终确认与支付。如需加急或有任何调配疑问，请随时联络客服。', 'Submit your wishlist order and our aromatherapist will confirm availability and payment with you personally. Need it sooner, or have a blending question? Message us anytime.')}</p>
              <p>{t(lang, '温馨提示：下单前请确保已阅读产品使用禁忌及适用人群（建议先行咨询）。因精油的天然精粹特性，下单即视为认可产品，暂不支持退换。同时，诚邀您亲临线下体验店，沉浸式感知每一款香氛的灵性与魅力。', 'Please review each product cautions and suitability before ordering; ask us if unsure. As natural concentrates, essential oils are final sale. You are also warmly invited to experience the scents in person at our studio.')}</p>

              <div className="flex gap-2">
                <button onClick={() => setShowService(!showService)} className="bg-[#1C2E20] text-[#E8DAC8] px-3 py-1.5 rounded-full text-[10px]">{t(lang, '联系客服', 'Contact us')}</button>
                <button onClick={() => setShowLocations(!showLocations)} className="bg-[#C5B49A] text-[#1C2E20] px-3 py-1.5 rounded-full text-[10px]">{t(lang, '线下体验店', 'Visit our studio')}</button>
              </div>

              {showService && (
                <div className="mt-2 pt-2 border-t border-[#C5B49A]/20 flex items-center justify-between text-[10px]">
                  <span>{t(lang, '客服微信号', 'WeChat support')}: unio-cs</span>
                  <button onClick={() => copyToClipboard('unio-cs')} className="text-blue-600 underline">{t(lang, '复制', 'Copy')}</button>
                </div>
              )}
              {showLocations && (
                <div className="space-y-1 mt-2 pt-2 border-t border-[#C5B49A]/20 text-[10px]">
                  {offlineLocations.map((loc) => (
                    <div key={loc.city} className="flex justify-between items-center">
                      <span>{loc.city} · {loc.address}</span>
                      <button onClick={() => copyToClipboard(`${loc.city} · ${loc.address}`)} className="text-blue-600 underline">{t(lang, '复制', 'Copy')}</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <input
              type="text"
              placeholder={t(lang, '请输入微信号或电话 (非必填)', 'WeChat ID or phone (optional)')}
              value={submitWechatId}
              onChange={(e) => setSubmitWechatId(e.target.value)}
              className="w-full p-2 border rounded text-sm text-[#2D2D2A]"
            />
            <div className="flex gap-2">
              <button onClick={() => setIsModalOpen(false)} className="flex-1 bg-gray-200 p-2 rounded-lg text-sm font-bold text-[#2D2D2A]">{t(lang, '取消', 'Cancel')}</button>
              <button onClick={submitSelectedOrders} className="flex-1 bg-[#1C2E20] text-white p-2 rounded-lg text-sm font-bold">{t(lang, '提交订单', 'Submit order')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {isEditing && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#2c2a26] text-[#f6f2eb] rounded-3xl border border-[#d2c4ad]/30 max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <h3 className="font-serif text-lg text-[#d2c4ad] font-medium border-b border-white/10 pb-3">
              {t(lang, '修改个人基础档案', 'Edit your profile')}
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#b4aca2] mb-1">{t(lang, '姓名 / 尊称', 'Name')}</label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-white/5 border border-white/15 text-white"
                />
              </div>

              <div>
                <label className="block text-[#b4aca2] mb-1">{t(lang, '联系电话', 'Phone')}</label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-white/5 border border-white/15 text-white"
                />
              </div>

              <div>
                <label className="block text-[#b4aca2] mb-1">{t(lang, '顺丰配送地址', 'Shipping address')}</label>
                <textarea
                  rows={2}
                  value={editForm.shippingAddress}
                  onChange={(e) => setEditForm({ ...editForm, shippingAddress: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-white/5 border border-white/15 text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 rounded-xl bg-white/10 text-white text-xs"
              >
                {t(lang, '取消', 'Cancel')}
              </button>
              <button
                onClick={handleSaveProfile}
                className="px-6 py-2 rounded-xl bg-[#d2c4ad] text-[#2c2a26] font-serif font-bold text-xs hover:bg-[#c5b59c]"
              >
                {t(lang, '保存档案', 'Save profile')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Alice Journal Prescription Card Modal */}
      {selectedCardPrescription && (
        <AliceJournalPrescriptionModal
          item={selectedCardPrescription}
          onClose={() => setSelectedCardPrescription(null)}
        />
      )}
    </div>
  );
};

interface PrescriptionCardModalProps {
  item: {
    id: string;
    date: string;
    title: string;
    concept: string;
    components: string[];
    carrier: string;
    coaBatch?: string;
    blendFormula?: string;
    aromatherapistNotes?: string;
  };
  onClose: () => void;
}

const AliceJournalPrescriptionModal: React.FC<PrescriptionCardModalProps> = ({ item, onClose }) => {
  const lang = useLang();
  const [copied, setCopied] = useState(false);

  const handlePrint = async () => {
    try {
      const el = document.getElementById('alice-prescription-print-card');
      if (el) {
        await printElementAsPNG(el, 2);
        return;
      }
    } catch (e) { console.warn('香气档案打印失败:', e); }
    window.print();
  };

  const handleCopy = () => {
    const text = lang === 'en'
      ? `[UNIO · Alice Journal Formula Card]\nFormula: ${item.title}\nRecord: ${item.id}\nCOA batch: ${item.coaBatch || 'UNIO-2026-COA'}\n\n“${item.aromatherapistNotes || item.concept}”\n\nIngredients:\n${item.components.map((c) => `• ${c}`).join('\n')}\nCarrier: ${item.carrier}\n\n— Alice Liu Yuanhong, Founder\nunioaroma.com`
      : `【UNIO 元香 · Alice 芳疗手记处方卡片】\n处方名称：${item.title}\n建档编号：${item.id}\nCOA批次：${item.coaBatch || 'UNIO-2026-COA'}\n\n“${item.aromatherapistNotes || item.concept}”\n\n配方成分：\n${item.components.map((c) => `• ${c}`).join('\n')}\n使用载体：${item.carrier}\n\n{t(lang, '—— 敬 品牌创始人 Alice 刘元红 亲笔', '— Alice Liu Yuanhong, Founder')}\n官网: unioaroma.com`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto print-modal-container">
      <div className="max-w-xl w-full my-auto space-y-0 relative">
        
        {/* Control Bar (Hidden during print) */}
        <div className="bg-[#1C2E20] text-[#E8DAC8] p-4 rounded-t-3xl border-x border-t border-[#8C7E6A]/40 flex items-center justify-between no-print shadow-2xl">
          <div className="flex items-center gap-2">
            <Feather className="w-4 h-4 text-[#A82E2E]" />
            <span className="font-serif text-xs sm:text-sm font-bold tracking-wider">
              {t(lang, 'Alice 芳疗手记 · 宣纸处方卡片', 'Alice Journal · Formula Card')}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#E8DAC8] text-xs font-serif transition-all flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copied ? t(lang, '已复制', 'Copied') : t(lang, '复制文案', 'Copy text')}</span>
            </button>

            <button
              onClick={handlePrint}
              className="px-4 py-1.5 rounded-xl bg-[#A82E2E] hover:bg-[#801e1e] text-white text-xs font-serif font-bold transition-all flex items-center gap-1.5 shadow-md cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t(lang, '打印 / 导出 PDF', 'Print / Export PDF')}</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Card Area */}
        <div id="alice-prescription-print-card" className="bg-[#F5F2EC] text-[#2D2D2A] p-6 sm:p-8 rounded-b-3xl border border-[#8C7E6A]/40 shadow-2xl space-y-5 relative overflow-hidden print-full-page">
          
          {/* Inner Decorative Rice Paper Frame */}
          <div className="absolute inset-2 border-2 border-[#8C7E6A]/20 rounded-2xl pointer-events-none p-1 no-print">
            <div className="w-full h-full border border-[#8C7E6A]/10 rounded-xl" />
          </div>

          {/* Card Header */}
          <div className="relative z-10 flex justify-between items-center border-b border-[#8C7E6A]/25 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#1C2E20] flex items-center justify-center border border-[#8C7E6A]/30 shadow-xs">
                <UnioLogo size={20} color="#d2c4ad" />
              </div>
              <div>
                <span className="font-serif text-sm font-bold tracking-[0.15em] text-[#1C2E20] block leading-none">
                  UNIO 元香
                </span>
                <span className="text-[8px] font-mono text-[#8C7E6A] tracking-wider uppercase block mt-0.5">
                  ALICE JOURNAL FORMULA CARD
                </span>
              </div>
            </div>

            {/* Red Vermilion Stamp (朱印章) */}
            <div className="flex items-center bg-[#A82E2E] text-white px-2.5 py-1 rounded-xs border border-[#801e1e] shadow-xs rotate-[-2deg]">
              <span className="font-serif text-[11px] font-bold tracking-widest leading-none">
                {t(lang, 'UNIO 审定', 'UNIO Approved')}
              </span>
            </div>
          </div>

          {/* Prescription Title & Metadata */}
          <div className="relative z-10 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono text-[#8C7E6A]">
              <span>{t(lang, '建档日期', 'Date')}: {item.date}</span>
              <span>{t(lang, '档案编码', 'Record')}: {item.id}</span>
            </div>
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#1C2E20] leading-snug">
              {item.title}
            </h3>
            {item.coaBatch && (
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#1C2E20]/10 text-[#1C2E20] font-mono text-[9px] font-bold">
                🔒 {t(lang, '实验室溯源批次', 'Lab traceability batch')}: {item.coaBatch}
              </span>
            )}
          </div>

          {/* Alice's Journal Reflections / Empathy Note */}
          <div className="relative z-10 p-4 rounded-2xl bg-[#EFECE6] border border-[#8C7E6A]/30 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-[#1C2E20]">
              <Feather className="w-3.5 h-3.5 text-[#A82E2E]" />
              <span>{t(lang, 'Alice 芳疗手记 · 情绪感知与意境', 'From Alice journal')}</span>
            </div>
            <p className="text-xs text-[#2D2D2A] leading-relaxed font-serif italic text-justify">
              “{item.aromatherapistNotes || item.concept}”
            </p>
            <div className="text-right text-[10px] font-serif text-[#8C7E6A] pt-1">
              —— 敬 品牌创始人 Alice 刘元红 亲笔
            </div>
          </div>

          {/* Botanical Ingredients Grid */}
          <div className="relative z-10 space-y-2">
            <span className="text-[10px] font-mono text-[#8C7E6A] font-bold uppercase tracking-wider block">
              {t(lang, '【处方协同植物成分 & 配比】', 'Botanical ingredients & ratio')}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              {item.components.map((comp, idx) => (
                <div key={idx} className="p-2.5 rounded-xl bg-white/80 border border-[#8C7E6A]/20 text-center font-serif">
                  <span className="font-bold text-[#1C2E20] block text-xs">{comp}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recommended Carrier & Usage */}
          <div className="relative z-10 p-3 rounded-xl bg-[#EFECE6]/60 border border-[#8C7E6A]/20 text-xs flex justify-between items-center">
            <span className="text-[#8C7E6A] font-serif">{t(lang, '建议调配与使用载体', 'Recommended carrier')}:</span>
            <span className="font-serif font-bold text-[#1C2E20]">{item.carrier}</span>
          </div>

          {/* Card Footer */}
          <div className="relative z-10 border-t border-[#8C7E6A]/25 pt-3 flex justify-between items-center text-[9px] font-sans text-[#8C7E6A]">
            <span className="font-serif text-[#1C2E20]">{t(lang, 'UNIO AROMA · 23年真实临床记录', 'UNIO AROMA · 23 years of practice records')}</span>
            <span className="font-mono">COA / MSDS Certified</span>
            <span>unioaroma.com</span>
          </div>

        </div>
      </div>
    </div>
  );
};

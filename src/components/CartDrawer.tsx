import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Trash2, Minus, Plus, ShoppingBag, CheckCircle2, MessageCircle, MapPin, Copy, ClipboardCheck } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useSettings } from '../context/SettingsContext';
import { useWishlist } from '../hooks/useWishlist';
import { Order, CartItem } from '../types';
import { PayPalCheckoutButton } from './PayPalCheckoutButton';
import { getSaleMode, getStock, WAITLIST_NOTE_PREFIX, SHIPPING_POLICY, CURATED_PRODUCTS, TEST_PAYPAL_CODE } from '../data/commerce';
import { useStockVersion } from '../data/stockConfig';
import { useCurrency, formatPrice, formatAmount, usdInt, parseCnyPrice } from '../lib/useCurrency';
import { useLang, t } from '../lib/useLang';
import { track } from '../lib/track';
import { MARKETS, marketOfCurrency } from '../lib/market';
import { validatePromoCode, storedRefCode, PromoResult } from '../lib/distribution';
import { validateCoupon, CouponResult, COUPON_REASON_LABEL } from '../lib/coupons';

// 线下店地址英文显示（默认三店；后台改过的地址原样显示，不臆造翻译）
const OFFLINE_EN: Record<string, { city: string; address: string }> = {
  '成都': { city: 'Chengdu', address: '2F, Yinshi Plaza, 99 Hongxing Rd. Sec. 3, Jinjiang District (Southwest Scent Studio)' },
  '宁波': { city: 'Ningbo', address: '520 Heyuan Rd., Eastern New Town, Yinzhou District (Sea-Breeze Aromatherapy Station)' },
  '泰国·芭提雅': { city: 'Pattaya, Thailand', address: '88 Central Pattaya Rd. (Southeast Asia Tropical Base)' },
};

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  wishlistCodes?: string[];
  onRemoveWishlist?: (codes: string[]) => void;
  /** 打开时若购物车有货，直接进入结算步骤（合并加购/快捷购买场景） */
  autoCheckout?: boolean;
  /** 心愿单直提模式：直接传入待提交商品（不经购物车），打开即进入确认提交页 */
  checkoutItems?: CartItem[] | null;
}

/**
 * 购物车抽屉：结算 → 微信 ID → 提交订单 → motion 确认动画
 * 提交后询问是否从心愿单移除已下单产品；集成快捷咨询（线下店地址一键复制）
 */
export function CartDrawer({ open, onClose, wishlistCodes = [], onRemoveWishlist, autoCheckout = false, checkoutItems = null }: CartDrawerProps) {
  const currency = useCurrency();
  const market = marketOfCurrency(currency);
  const mkt = MARKETS[market];
  const lang = useLang();
  useStockVersion(); // 后台库存覆盖到达后重渲染
  // 直提模式：传入 checkoutItems → 打开即进入确认提交页
  const [prevOpen, setPrevOpen] = useState(false);
  React.useEffect(() => {
    if (open && !prevOpen) {
      if (checkoutItems && checkoutItems.length > 0) {
        setStep('checkout');
      } else if (autoCheckout) {
        setStep((s) => (s === 'cart' ? 'checkout' : s));
      } else {
        setStep('cart');
      }
    }
    setPrevOpen(open);
  }, [open, prevOpen, autoCheckout, checkoutItems]);
  const { cart, addToCart, removeFromCart, updateQty, clearCart, cartTotal, submitOrder } = useCart();
  const { offlineLocations } = useSettings();
  const [wechatId, setWechatId] = useState('');
  const [contactChannel, setContactChannel] = useState<'WhatsApp' | '微信' | 'Email'>('WhatsApp');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [note, setNote] = useState('');
  const [step, setStep] = useState<'cart' | 'checkout' | 'done'>((autoCheckout || (checkoutItems && checkoutItems.length > 0)) ? 'checkout' : 'cart'); // 首次点击去结算直达结算步
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [removeFromWishlist, setRemoveFromWishlist] = useState(true);
  const [copiedCity, setCopiedCity] = useState<string | null>(null);
  // 分销双轨：结账填码优先于推广链接归因；一单只走一轨
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState<PromoResult | null>(null);
  const [promoMsg, setPromoMsg] = useState('');
  const [promoChecking, setPromoChecking] = useState(false);
  // 优惠券：一单限一张、不可与批发价叠加、可与推广码同用（佣金按优惠后实付）
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<CouponResult | null>(null);
  const [couponMsg, setCouponMsg] = useState('');
  const [couponChecking, setCouponChecking] = useState(false);
  React.useEffect(() => {
    const ref = storedRefCode();
    if (ref && !promo) validatePromoCode(ref).then((r) => { if (r && r.kind === 'affiliate') setPromo(r); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const applyPromo = async () => {
    if (!promoInput.trim() || promoChecking) return;
    setPromoChecking(true);
    const r = await validatePromoCode(promoInput);
    setPromoChecking(false);
    if (!r) { setPromo(null); setPromoMsg(t(lang, '码无效或已停用', 'Code invalid or inactive')); return; }
    setPromo(r);
    setPromoMsg(r.kind === 'wholesale'
      ? t(lang, `批发码已生效：批发价 ${Math.round((r.discountRate || 1) * 100)} 折，起订 ${r.moqQty || 0} 件`, `Wholesale code applied`)
      : t(lang, '推广码已生效，感谢支持推广者', 'Promo code applied'));
  };

  const copyLocation = (city: string, address: string) => {
    try {
      navigator.clipboard.writeText(`${city} · ${address}`);
      setCopiedCity(city);
      setTimeout(() => setCopiedCity(null), 1500);
    } catch (e) {
      console.error('copy failed', e);
    }
  };

  // 直提模式：显示/提交 checkoutItems；否则用购物车
  const submitItems = checkoutItems && checkoutItems.length > 0 ? checkoutItems : cart;
  const submitTotal = submitItems.reduce((sum, i) => {
    const price = parseCnyPrice(i.price);
    return sum + price * i.qty;
  }, 0);
  // 库存模型：默认每款库存 1 件可直接下单；超出库存的数量走「到货提醒」（不收款）
  const directItems: CartItem[] = [];
  const inquiryItems: CartItem[] = []; // 超出库存部分（到货提醒）
  submitItems.forEach((i) => {
    const stock = getStock(i.code);
    if (stock > 0) directItems.push({ ...i, qty: Math.min(i.qty, stock) });
    if (i.qty > stock) inquiryItems.push({ ...i, qty: i.qty - stock });
  });
  const sumOf = (items: CartItem[]) =>
    items.reduce((sum, i) => sum + (parseCnyPrice(i.price)) * i.qty, 0);
  const directTotal = sumOf(directItems);
  // 美元精确合计：严选好物按 .99 标价实收，馆藏按整数美元，杜绝 .23 类乱尾数
  const unitUsd = (i: CartItem) => { const c = CURATED_PRODUCTS.find((x) => x.code === i.code); return c ? c.priceUsd : usdInt(parseCnyPrice(i.price)); };
  const displayTotal = (items: CartItem[], cny: number) => currency === 'USD' ? `$${items.reduce((a, i) => a + unitUsd(i) * i.qty, 0).toFixed(2).replace(/\.00$/, '')}` : formatAmount(cny, currency);
  const directUsd = directItems.reduce((sum, i) => {
    const curated = CURATED_PRODUCTS.find((c) => c.code === i.code);
    const unit = curated ? curated.priceUsd : usdInt(parseCnyPrice(i.price));
    return sum + unit * i.qty;
  }, 0);
  const inquiryTotal = sumOf(inquiryItems);
  const directQty = directItems.reduce((a, i) => a + i.qty, 0);
  const wholesaleOk = promo?.kind === 'wholesale'
    && directQty >= (promo.moqQty || 0)
    && (promo.moqAmount ? directTotal >= promo.moqAmount : true);
  const wholesaleDiscount = wholesaleOk ? (promo?.discountRate || 1) : 1;
  // 优惠券有效性随市场/金额/批发状态实时判定，失效自动不抵扣（不悄悄多收/少收）
  const couponSubtotal = market === 'CN' ? directTotal : directUsd;
  const couponEffective = !!coupon && !wholesaleOk
    && coupon.currency === mkt.currency && couponSubtotal >= coupon.minAmount
    && directItems.length > 0;
  const couponDiscount = couponEffective
    ? Math.min(coupon!.discountAmount, couponSubtotal) : 0;
  const couponFreeShip = couponEffective && coupon!.freeShipping;
  const payTotalCny = wholesaleOk ? directTotal * wholesaleDiscount
    : Math.max(0, directTotal - (market === 'CN' ? couponDiscount : 0));
  const payTotalUsd = Math.round((wholesaleOk ? directUsd * wholesaleDiscount
    : Math.max(0, directUsd - (market === 'US' ? couponDiscount : 0))) * 100) / 100;
  // 纯 $1 测试单免邮（混入正常商品则恢复正常运费规则）
  const testOnly = directItems.length > 0 && directItems.every((i) => i.code === TEST_PAYPAL_CODE);
  const shippingUsdCharged = testOnly || couponFreeShip || payTotalUsd >= mkt.freeShipThreshold ? 0 : (mkt.shipFee || 0);
  const couponMeta = couponEffective ? {
    couponCode: coupon!.code, couponDiscount,
    couponSubtotal, couponShippingSaved: couponFreeShip ? (market === 'US' ? 12 : 86) : 0,
  } : {};
  const couponNote = couponEffective
    ? ` · 优惠券 ${coupon!.code}${coupon!.freeShipping ? ' 免邮' : ` 抵扣 ${market === 'CN' ? '¥' : '$'}${couponDiscount.toFixed(2)}`}`
    : '';
  const applyCoupon = async () => {
    if (!couponInput.trim() || couponChecking) return;
    if (wholesaleOk) {
      setCouponMsg(t(lang, '批发价订单不可叠加优惠券（一单限一种优惠）', 'Coupons cannot stack with wholesale pricing'));
      return;
    }
    setCouponChecking(true);
    const subtotal = market === 'CN' ? directTotal : directUsd;
    const r = await validateCoupon(couponInput, mkt.currency, subtotal,
      wechatId.trim() ? `${contactChannel}: ${wechatId.trim()}` : undefined);
    setCouponChecking(false);
    if (r.ok === false) {
      const reason: string = r.reason;
      const minAmount = 'minAmount' in r ? r.minAmount : undefined;
      setCoupon(null);
      setCouponMsg(reason === 'unavailable'
        ? t(lang, '优惠券服务尚未开通，不影响正常结账', 'Coupons not yet available; checkout unaffected')
        : t(lang, COUPON_REASON_LABEL[reason]?.zh || '券码无效',
            COUPON_REASON_LABEL[reason]?.en || 'Coupon invalid')
          + (reason === 'below_min' && minAmount
            ? t(lang, `（满 ${market === 'CN' ? '¥' : '$'}${minAmount} 可用）`, ` (min ${market === 'CN' ? '¥' : '$'}${minAmount})`) : ''));
      return;
    }
    setCoupon(r.coupon);
    setCouponMsg(r.coupon.freeShipping
      ? t(lang, '免邮券已生效，本单免运费', 'Free-shipping coupon applied')
      : t(lang, `优惠券已生效，抵扣 ${market === 'CN' ? '¥' : '$'}${r.coupon.discountAmount.toFixed(2)}`,
          `Coupon applied: -$${r.coupon.discountAmount.toFixed(2)}`));
  };

  const promoMeta = promo
    ? promo.kind === 'wholesale'
      ? (wholesaleOk ? { channel: 'wholesale' as const, wholesaleCode: promo.code } : { channel: 'retail' as const })
      : { channel: 'affiliate' as const, affiliateCode: promo.code }
    : { channel: 'retail' as const };
  // 漏斗埋点：进入结算步骤记 checkout_start（金额为现货部分美元额，无 PII）
  React.useEffect(() => {
    // 仅现货可付款时记 checkout_start：空车/纯到货提醒进结算不算结账流失（2026-12-22 实测 qty=0/$0 一条）
    if (open && step === 'checkout' && directItems.length > 0) {
      track('checkout_start', { qty: directItems.reduce((a, i) => a + i.qty, 0), valueUsd: directUsd });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, step]);
  const removeLines = (items: CartItem[]) => {
    if (!(checkoutItems && checkoutItems.length > 0)) {
      items.forEach((i) => removeFromCart(i.code, i.price));
    }
  };

  const handleSubmit = async () => {
    if (!wechatId.trim() || inquiryItems.length === 0 || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 800)); // 模拟网络延迟，防止重复点击
      const order = submitOrder(
        `${contactChannel}: ${wechatId.trim()}`,
        inquiryItems,
        `${WAITLIST_NOTE_PREFIX}：超出库存，到货后联系（${contactChannel}）${note.trim() ? ' · ' + note.trim() : ''}`,
        undefined,
        { currency, market, paymentMethod: 'waitlist' }
      );
    if (order) {
      // 到货提醒部分从购物车扣除，保留现货部分继续结算
      if (!(checkoutItems && checkoutItems.length > 0)) {
        inquiryItems.forEach((i) => {
          const stock = getStock(i.code);
          if (stock > 0) updateQty(i.code, stock, i.price);
          else removeFromCart(i.code, i.price);
        });
      }
      setLastOrder(order);
      if (removeFromWishlist && onRemoveWishlist && wishlistCodes.length > 0) {
        const orderedCodes = order.items.map((i) => i.code);
        onRemoveWishlist(orderedCodes.filter((c) => wishlistCodes.includes(c)));
      }
      track('waitlist_submit', {
        productCode: order.items.length === 1 ? order.items[0].code : undefined,
        qty: order.items.reduce((a, i) => a + i.qty, 0),
      });
      sendOrderEmail({
        type: 'waitlist',
        orderId: order.id,
        items: order.items,
        contact: `${contactChannel}: ${wechatId.trim()}`,
      });
      setStep('done');
      setWechatId('');
      setNote('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const [paypalError, setPaypalError] = useState('');
  // 订单自动邮件（买家确认信 + 后台提醒），失败不影响下单
  const sendOrderEmail = (payload: Record<string, unknown>) => {
    try {
      fetch('/api/order-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => {});
    } catch (e) { /* ignore */ }
  };


  const handlePayPalSuccess = (details: { orderId: string; payerEmail: string; amountUsd: number; shippingAddress?: string }) => {
    // 漏斗埋点：PayPal capture 成功记 order_paid（只记金额/件数，不记邮箱）
    track('order_paid', {
      productCode: directItems.length === 1 ? directItems[0].code : undefined,
      qty: directItems.reduce((a, i) => a + i.qty, 0),
      valueUsd: details.amountUsd,
    });
    const order = submitOrder(
      details.payerEmail || 'paypal-buyer',
      directItems,
      `PayPal 已付款 $${details.amountUsd.toFixed(2)} USD · PayPal 订单号 ${details.orderId}${couponNote}${details.shippingAddress ? ' · 收货：' + details.shippingAddress : ''}${note.trim() ? ' · ' + note.trim() : ''}`,
      undefined,
      { currency: 'USD', market: 'US', paymentMethod: 'paypal', ...promoMeta, ...couponMeta,
        shippingFee: shippingUsdCharged, revenueAmount: details.amountUsd,
        totalOverrideCny: payTotalCny }
    );
    if (order) {
      removeLines(directItems);
      setLastOrder(order);
      if (removeFromWishlist && onRemoveWishlist && wishlistCodes.length > 0) {
        const orderedCodes = order.items.map((i) => i.code);
        onRemoveWishlist(orderedCodes.filter((c) => wishlistCodes.includes(c)));
      }
      sendOrderEmail({
        type: 'paid',
        orderId: order.id,
        items: order.items,
        amountUsd: details.amountUsd,
        buyerEmail: details.payerEmail,
      });
      setStep('done');
      setNote('');
    }
  };

  // 中国市场线下支付：微信/支付宝资质未齐灰置占位，线下下单进待核销（pending），
  // 客服联系确认收款信息后核销转已付款。绝不展示个人收款码、绝不伪造开通。
  const handleOfflineSubmit = async () => {
    if (!wechatId.trim() || directItems.length === 0 || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      const order = submitOrder(
        `${contactChannel}: ${wechatId.trim()}`,
        directItems,
        `线下支付待核销 · 中国市场 CNY ¥${payTotalCny.toFixed(2)}${wholesaleOk ? ` · 批发价${Math.round(wholesaleDiscount*100)}折（码 ${promo?.code}）` : ''}${couponNote}${couponFreeShip ? ' · 免邮券免运费' : directTotal >= mkt.freeShipThreshold ? ' · 满¥299包邮（暂定）' : ' · 未满¥299，运费¥86（暂定）'}${note.trim() ? ' · ' + note.trim() : ''}`,
        wholesaleDiscount,
        { currency: 'CNY', market: 'CN', paymentMethod: 'offline', ...promoMeta, ...couponMeta,
          shippingFee: 0, revenueAmount: payTotalCny, totalOverrideCny: payTotalCny }
      );
      if (order) {
        removeLines(directItems);
        setLastOrder(order);
        if (removeFromWishlist && onRemoveWishlist && wishlistCodes.length > 0) {
          onRemoveWishlist(order.items.map((i) => i.code).filter((c) => wishlistCodes.includes(c)));
        }
        track('offline_order_submit', { qty: directItems.reduce((a, i) => a + i.qty, 0) });
        sendOrderEmail({ type: 'waitlist', orderId: order.id, items: order.items, contact: `${contactChannel}: ${wechatId.trim()}`, totalCny: directTotal });
        setStep('done');
        setWechatId('');
        setNote('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const orderStatusLabel: Record<string, string> = {
    pending: t(lang, '待处理', 'Pending'),
    paid: t(lang, '已核销', 'Paid'),
    prepared: t(lang, '待配货', 'Preparing'),
    shipped: t(lang, '已发货', 'Shipped'),
    delivered: t(lang, '已收货', 'Delivered'),
    cancelled: t(lang, '已取消', 'Cancelled'),
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[120] bg-black/40 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="absolute right-0 top-0 bottom-0 w-full max-w-md bg-[#F9F7F2] shadow-2xl flex flex-col"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* 头部 */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#d2c4ad]/25 bg-gradient-to-r from-[#2c2a26] to-[#16211b]">
              <h3 className="font-serif text-lg font-bold text-[#d2c4ad] flex items-center gap-2">
                <ShoppingBag size={18} />
                {step === 'done' ? t(lang, '订单已提交', 'Order submitted') : t(lang, '购物车', 'Cart')}
              </h3>
              <button onClick={onClose} aria-label={t(lang,'关闭购物车','Close cart')} className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#b4aca2] hover:text-white hover:bg-white/10 transition-colors">
                <X size={18} />
              </button>
            </div>

            {step === 'cart' && (
              <>
                {/* 商品列表 */}
                <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
                  {cart.length === 0 ? (
                    <div className="text-center py-16 text-slate-400 text-sm space-y-3">
                      <img loading="lazy" decoding="async" src="/henry-mascot.svg" alt="Henry" className="w-20 h-20 mx-auto rounded-full object-cover ring-2 ring-[#D4AF37]/50" />
                      <p className="font-serif text-[#2D2D2A]">{t(lang, '购物车还是空的', 'Your cart is empty')}</p>
                      <p className="text-xs leading-relaxed">{t(lang, '从本月严选开始，或按夜晚、晨间、专注的时刻去馆藏找香。', 'Start with this month’s picks, or shop the collection by moment.')}</p>
                      <div className="flex flex-wrap justify-center gap-2 pt-1">
                        <button onClick={() => { onClose(); window.location.hash = '#/pavilion'; }} className="px-4 min-h-[44px] rounded-full bg-[#D75437] text-white text-xs font-semibold hover:bg-[#c4452a] transition-colors">{t(lang, '看本月严选', 'View Monthly Picks')}</button>
                        <button onClick={() => { onClose(); window.location.hash = '#/collection'; }} className="px-4 min-h-[44px] rounded-full bg-white border border-[#8C7E6A]/40 text-[#2D2D2A] text-xs font-semibold hover:border-[#D4AF37] transition-colors">{t(lang, '逛完整馆藏', 'Browse Collection')}</button>
                      </div>
                      <button onClick={() => { onClose(); window.location.hash = '#/story'; window.scrollTo({top:0}); }} className="min-h-[44px] px-3 text-xs text-[#8C7E6A] underline decoration-[#D4AF37]/60 underline-offset-4 hover:text-[#2D2D2A] transition-colors">{t(lang, '还没想好？先读 UNIO 的品牌故事', 'Not sure yet? Read the UNIO story first')} →</button>
                    </div>
                  ) : (
                    cart.map((item) => (
                      <div key={`${item.code}-${item.price}`} className="flex items-center gap-3 bg-white rounded-xl p-3 border border-[#d2c4ad]/15 shadow-sm">
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-mono text-[#8C7E6A]">{item.code}</p>
                          <p className="font-semibold text-[#2D2D2A] text-sm truncate">{lang === 'en' ? (item.en || item.cn) : item.cn}</p>
                          <p className="text-[11px] text-slate-400 truncate">{lang === 'en' ? item.code : item.en}</p>
                          <p className="text-[#D75437] font-bold text-sm mt-0.5">{currency === 'USD' ? `$${unitUsd(item).toFixed(2).replace(/\.00$/, '')}` : formatPrice(item.price, currency)}
                            <span className={`ml-2 text-[9px] px-1.5 py-0.5 rounded-full font-semibold align-middle ${getSaleMode(item.code) === 'direct' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                              {getStock(item.code) > 0 ? t(lang, `现货 ${getStock(item.code)} 件`, `In stock (${getStock(item.code)})`) : t(lang, '暂时无货', 'Out of stock')}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => updateQty(item.code, item.qty - 1, item.price)} className="min-w-[44px] min-h-[44px] rounded-md bg-[#EFEDE7] flex items-center justify-center text-slate-500 hover:bg-[#d2c4ad]/30 transition-colors">
                            <Minus size={12} />
                          </button>
                          <span className="w-7 text-center text-sm font-medium">{item.qty}</span>
                          <button onClick={() => updateQty(item.code, item.qty + 1, item.price)} className="min-w-[44px] min-h-[44px] rounded-md bg-[#EFEDE7] flex items-center justify-center text-slate-500 hover:bg-[#d2c4ad]/30 transition-colors">
                            <Plus size={12} />
                          </button>
                        </div>
                        <button onClick={() => removeFromCart(item.code, item.price)} aria-label={t(lang,'移除','Remove item')} className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 transition-colors">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* 底部结算栏 */}
                {cart.length > 0 && (
                  <div className="px-5 py-4 border-t border-[#d2c4ad]/25 bg-white/60 backdrop-blur-sm space-y-2">
                    {(() => { const cur = market === 'CN' ? cartTotal : cart.reduce((a, i) => a + unitUsd(i) * i.qty, 0); const left = Math.max(0, mkt.freeShipThreshold - cur); const sym = market === 'CN' ? '¥' : '$'; return (
                      <div className="space-y-1.5">
                        <p className="text-xs text-[#7A6C55]">{cart.length > 0 && cart.every((i) => i.code === TEST_PAYPAL_CODE)
                          ? t(lang, '测试订单免邮，总价 $1', 'Test order — free shipping, total $1')
                          : left > 0
                          ? t(lang, `再加 ${sym}${left.toFixed(2).replace(/\.00$/, '')} 即可免邮${market === 'CN' ? '（满 ¥299 包邮暂定，未满运费 ¥86 暂定）' : '（未满运费 $12）'}`, `Add ${sym}${left.toFixed(2).replace(/\.00$/, '')} more for free shipping (otherwise $12)`)
                          : t(lang, `已满 ${sym}${mkt.freeShipThreshold}，本单免邮${mkt.thresholdTentative ? '（门槛暂定）' : ''}`, `Your order ships free (${sym}${mkt.freeShipThreshold}+)`)}</p>
                        <div className="h-1.5 rounded-full bg-[#EFEDE7] overflow-hidden"><div className="h-full rounded-full bg-[#D4AF37] transition-all" style={{ width: `${Math.min(100, (cur / mkt.freeShipThreshold) * 100)}%` }} /></div>
                      </div> ); })()}
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">{t(lang, '合计', 'Total')}</span>
                      <span className="font-bold text-lg text-[#D75437]">{displayTotal(cart, cartTotal)}</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={clearCart}
                        className="flex-1 min-h-[48px] py-2.5 rounded-xl border border-[#d2c4ad]/40 text-[#8C7E6A] text-sm hover:bg-[#EFEDE7] transition-colors"
                      >
                        {t(lang, '清空', 'Clear')}
                      </button>
                      <button
                        onClick={() => setStep('checkout')}
                        className="flex-[2] py-2.5 rounded-xl bg-gradient-to-r from-[#D75437] to-[#c4452a] text-white text-sm font-semibold hover:shadow-lg hover:shadow-[#D75437]/25 transition-all"
                      >
                        {t(lang, '去结算', 'Checkout')}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {step === 'checkout' && (
              <>
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                  {inquiryItems.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800 leading-relaxed">
                    {t(lang, `超出库存（${inquiryItems.reduce((n, i) => n + i.qty, 0)} 件）：这部分暂时无货，不收款。留下联系方式，到货后第一时间提醒您。`, `Beyond stock (${inquiryItems.reduce((n, i) => n + i.qty, 0)} item(s)): out of stock for now, no charge. Leave your contact and we will notify you first when it returns.`)}
                  </div>
                  )}
                  {directItems.length > 0 && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] text-emerald-800 leading-relaxed">
                    {t(lang, `现货可下单（${directItems.reduce((n, i) => n + i.qty, 0)} 件 · ${displayTotal(directItems, directTotal)}）：每款默认库存 1 件，可直接付款下单；发货前我们会再次确认，如缺货全额退款。`, `In stock and ready to order (${directItems.reduce((n, i) => n + i.qty, 0)} item(s) · ${displayTotal(directItems, directTotal)}): each work starts with 1 in stock. We reconfirm before shipping; full refund if unavailable.`)}
                  </div>
                  )}
                  {(inquiryItems.length > 0 || (market === 'CN' && directItems.length > 0)) && (
                  <div className="rounded-xl border border-[#D75437]/25 bg-[#D75437]/5 p-3">
                    <p className="text-xs font-semibold text-[#D75437] mb-2 flex items-center gap-1.5">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
                      {inquiryItems.length > 0 ? t(lang, '留下联系方式，到货提醒您', 'Leave your contact for a restock alert') : '留下联系方式，客服确认线下付款'}
                    </p>
                    <div className="flex gap-1.5 mb-2">
                      {(['WhatsApp', '微信', 'Email'] as const).map((ch) => (
                        <button
                          key={ch}
                          onClick={() => setContactChannel(ch)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                            contactChannel === ch ? 'bg-[#D75437] text-white' : 'bg-white border border-[#d2c4ad]/50 text-slate-500'
                          }`}
                        >
                          {ch === '微信' ? t(lang, '微信', 'WeChat') : ch}
                        </button>
                      ))}
                    </div>
                    <label className="text-xs font-medium text-slate-500 block mb-1.5">{contactChannel === '微信' ? t(lang, '微信', 'WeChat') : contactChannel}{inquiryItems.length > 0 ? t(lang, '（到货后联系您）', ' (we will contact you when restocked)') : '（客服通过此方式确认收款与收货）'}</label>
                    <input
                      value={wechatId}
                      onChange={(e) => setWechatId(e.target.value)}
                      placeholder={contactChannel === 'Email' ? 'you@example.com' : contactChannel === 'WhatsApp' ? '+1 555 000 1234' : t(lang, '请输入微信 ID', 'Your WeChat ID')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#d2c4ad]/40 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#D75437]/50"
                    />
                    <p className="text-[11px] text-slate-400 mt-1.5">{inquiryItems.length > 0 ? t(lang, '到货后我们通过该方式联系您，确认后再付款，请确保填写正确。', 'We will reach out here when it is back; you pay only after confirming. Please double-check your details.') : '提交后客服联系您确认线下付款方式与收货地址，核销到账后发货。'}</p>
                  </div>
                  )}
                  <div>
                    <label className="text-xs font-medium text-slate-500 block mb-1.5">{t(lang, '推广码 / 批发码（可选）', 'Promo / wholesale code (optional)')}</label>
                    <div className="flex gap-2">
                      <input value={promoInput} onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        placeholder={promo ? promo.code : t(lang, '输入码后点应用', 'Enter code')}
                        className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#d2c4ad]/40 bg-white text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#d2c4ad]/50" />
                      <button onClick={applyPromo} disabled={!promoInput.trim() || promoChecking}
                        className="px-4 min-h-[44px] rounded-xl bg-[#2c2a26] text-[#d2c4ad] text-sm font-semibold disabled:opacity-40">
                        {promoChecking ? '…' : t(lang, '应用', 'Apply')}
                      </button>
                    </div>
                    {promoMsg && <p className="text-[11px] mt-1.5 text-slate-500">{promoMsg}</p>}
                    {promo?.kind === 'wholesale' && !wholesaleOk && (
                      <p className="text-[11px] mt-1 text-amber-700">{t(lang, `批发需满 ${promo.moqQty || 0} 件${promo.moqAmount ? ` 且满 ¥${promo.moqAmount}` : ''}，当前 ${directQty} 件，未达起订按零售价结算`, 'Wholesale MOQ not met; retail price applies')}</p>
                    )}
                    {wholesaleOk && <p className="text-[11px] mt-1 text-emerald-700">{t(lang, `批发价已应用：${Math.round(wholesaleDiscount * 100)} 折`, 'Wholesale price applied')}</p>}
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-500 block mb-1.5">{t(lang, '优惠券（可选）', 'Coupon (optional)')}</label>
                    <div className="flex gap-2">
                      <input value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder={coupon ? coupon.code : t(lang, '输入券码后点应用', 'Enter coupon code')}
                        className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#d2c4ad]/40 bg-white text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#d2c4ad]/50" />
                      <button onClick={applyCoupon} disabled={!couponInput.trim() || couponChecking}
                        className="px-4 min-h-[44px] rounded-xl bg-[#2c2a26] text-[#d2c4ad] text-sm font-semibold disabled:opacity-40">
                        {couponChecking ? '…' : t(lang, '应用', 'Apply')}
                      </button>
                      {coupon && (
                        <button onClick={() => { setCoupon(null); setCouponInput(''); setCouponMsg(''); }}
                          className="px-3 min-h-[44px] rounded-xl border border-[#d2c4ad]/40 text-[#8C7E6A] text-sm">
                          {t(lang, '移除', 'Remove')}
                        </button>
                      )}
                    </div>
                    {couponMsg && <p className={`text-[11px] mt-1.5 ${couponEffective ? 'text-emerald-700' : 'text-slate-500'}`}>{couponMsg}</p>}
                    {coupon && !couponEffective && (
                      <p className="text-[11px] mt-1 text-amber-700">
                        {wholesaleOk
                          ? t(lang, '批发价订单不可叠加优惠券，本单券未抵扣', 'Coupon not applied on wholesale orders')
                          : coupon.currency !== mkt.currency
                          ? t(lang, '此券不适用于当前市场，本单未抵扣', 'Coupon not valid in this market')
                          : t(lang, `未满使用门槛 ${market === 'CN' ? '¥' : '$'}${coupon.minAmount}，本单未抵扣`, `Below coupon minimum $${coupon.minAmount}`)}
                      </p>
                    )}
                    <p className="text-[11px] mt-1.5 text-slate-400 leading-relaxed">
                      {t(lang, '规则：一单限用一张券；不可与批发价叠加；可与推广码同用。免邮门槛按优惠后商品额判定，免邮券可直接免运费。',
                        'One coupon per order; cannot stack with wholesale pricing; can combine with a promo code. Free-shipping threshold applies after discount.')}
                    </p>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-500 block mb-1.5">{t(lang, '备注（可选）', 'Note (optional)')}</label>
                    <input
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder={t(lang, '如：希望顺丰发货 / 需要发票', 'e.g. gift wrap / invoice needed')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#d2c4ad]/40 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#d2c4ad]/50"
                    />
                  </div>
                  <div className="bg-white rounded-xl border border-[#d2c4ad]/20 p-3 space-y-1.5">
                    <p className="text-xs font-semibold text-[#8C7E6A] flex items-center gap-1.5">
                      <MapPin size={12} /> {t(lang, '线下体验店（快捷咨询）', 'Visit us in store')}
                    </p>
                    {offlineLocations.map((loc) => (
                      <button
                        key={loc.city}
                        onClick={() => copyLocation(loc.city, loc.address)}
                        className="w-full flex items-center justify-between text-left text-[11px] text-slate-500 hover:text-[#2D2D2A] hover:bg-[#EFEDE7] rounded-lg px-2 py-1.5 transition-colors group"
                      >
                        <span className="truncate">
                          <span className="font-medium text-[#2D2D2A]">{lang === 'en' ? (OFFLINE_EN[loc.city]?.city || loc.city) : loc.city}</span> · {lang === 'en' ? (OFFLINE_EN[loc.city]?.address || loc.address) : loc.address}
                        </span>
                        {copiedCity === loc.city ? (
                          <ClipboardCheck size={13} className="text-emerald-500 flex-shrink-0" />
                        ) : (
                          <Copy size={13} className="opacity-0 group-hover:opacity-60 flex-shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#d2c4ad]/25 bg-white/60 space-y-2 overflow-y-auto max-h-[62dvh] shrink-0">
                  {inquiryItems.length > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">{t(lang, `到货提醒（${inquiryItems.reduce((n, i) => n + i.qty, 0)} 件 · 不收款）`, `Waitlist (${inquiryItems.reduce((n, i) => n + i.qty, 0)} · no charge now)`)}</span>
                    <span className="font-bold text-[#D75437]">{displayTotal(inquiryItems, inquiryTotal)}</span>
                  </div>
                  )}
                  {directItems.length > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">{t(lang, `现货合计（${directItems.reduce((n, i) => n + i.qty, 0)} 件 · 直接下单）`, `In-stock total (${directItems.reduce((n, i) => n + i.qty, 0)} · order now)`)}</span>
                    <span className="font-bold text-emerald-700">{displayTotal(directItems, directTotal)}</span>
                  </div>
                  )}
                  {couponEffective && couponDiscount > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">{t(lang, `优惠券 ${coupon!.code} 抵扣`, `Coupon ${coupon!.code}`)}</span>
                    <span className="font-bold text-[#D75437]">-{market === 'CN' ? '¥' : '$'}{couponDiscount.toFixed(2)}</span>
                  </div>
                  )}
                  {couponFreeShip && (
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">{t(lang, `免邮券 ${coupon!.code}`, `Free-shipping coupon ${coupon!.code}`)}</span>
                    <span className="font-bold text-emerald-700">{t(lang, '运费 ¥0', 'Shipping $0')}</span>
                  </div>
                  )}
                  {directItems.length > 0 && (wholesaleOk || couponEffective) && (
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">{t(lang, '优惠后商品额', 'Goods after discount')}</span>
                    <span className="font-bold">{market === 'CN' ? `¥${payTotalCny.toFixed(2)}` : `$${payTotalUsd.toFixed(2)}`}</span>
                  </div>
                  )}
                  <div className="flex gap-2">
                    <button onClick={() => (checkoutItems && checkoutItems.length > 0 ? onClose() : setStep('cart'))} className="flex-1 min-h-[48px] py-2.5 rounded-xl border border-[#d2c4ad]/40 text-[#8C7E6A] text-sm hover:bg-[#EFEDE7] transition-colors">
                      {checkoutItems && checkoutItems.length > 0 ? t(lang, '取消', 'Cancel') : t(lang, '返回', 'Back')}
                    </button>
                    {inquiryItems.length > 0 && (
                    <button
                      onClick={handleSubmit}
                      disabled={!wechatId.trim() || isSubmitting}
                      className={`flex-[2] min-h-[48px] py-2.5 rounded-xl bg-gradient-to-r from-[#2c2a26] to-[#16211b] text-[#d2c4ad] text-sm font-semibold disabled:opacity-40 hover:shadow-lg transition-all flex items-center justify-center gap-2 ${isSubmitting ? 'cursor-wait' : ''}`}
                    >
                      {isSubmitting ? (
                        <>
                          <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" /></svg>
                          {t(lang, '正在提交...', 'Submitting...')}
                        </>
                      ) : (
                        t(lang, '提交到货提醒', 'Join the waitlist')
                      )}
                    </button>
                    )}
                  </div>
                  {directItems.length > 0 && market === 'CN' && (
                  <>
                  <div className="flex items-center gap-3 pt-1">
                    <span className="flex-1 h-px bg-[#d2c4ad]/30" />
                    <span className="text-[11px] text-slate-400">中国市场 · 人民币结算</span>
                    <span className="flex-1 h-px bg-[#d2c4ad]/30" />
                  </div>
                  <div className="space-y-2" role="radiogroup" aria-label="支付方式">
                    {(['微信支付', '支付宝'] as const).map((name) => (
                      <button key={name} type="button" disabled aria-disabled="true"
                        className="w-full min-h-[48px] flex items-center justify-between rounded-xl border border-slate-200 bg-slate-100 px-4 text-sm text-slate-400 cursor-not-allowed">
                        <span>{name}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-500 font-semibold">即将开通</span>
                      </button>
                    ))}
                    <div className="w-full min-h-[48px] flex items-center justify-between rounded-xl border-2 border-[#D75437]/60 bg-white px-4 text-sm font-semibold text-[#2D2D2A]" aria-checked="true" role="radio">
                      <span>线下支付（客服确认）</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">当前可用</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">微信/支付宝支付即将开通，暂时请线下支付：提交订单后客服联系您确认付款方式与收货地址，到账核销后发货。满 ¥299 包邮（暂定），未满运费 ¥86（暂定）。</p>
                  <button onClick={handleOfflineSubmit} disabled={!wechatId.trim() || isSubmitting}
                    className="w-full min-h-[48px] py-2.5 rounded-xl bg-gradient-to-r from-[#D75437] to-[#c4452a] text-white text-sm font-semibold disabled:opacity-40 hover:shadow-lg transition-all">
                    {isSubmitting ? '正在提交...' : `提交线下支付订单 · ¥${payTotalCny.toFixed(2).replace(/\.00$/, '')}`}
                  </button>
                  {!wechatId.trim() && <p className="text-center text-[11px] text-slate-400">请先在上方留下联系方式</p>}
                  </>
                  )}
                  {directItems.length > 0 && market === 'US' && (
                  <>
                  <div className="flex items-center gap-3 pt-1">
                    <span className="flex-1 h-px bg-[#d2c4ad]/30" />
                    <span className="text-[11px] text-slate-400">{t(lang, '直接下单 · PayPal 美元结账', 'Order now · PayPal checkout (USD)')}</span>
                    <span className="flex-1 h-px bg-[#d2c4ad]/30" />
                  </div>
                  <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-[11px] text-sky-900 leading-relaxed">
                    <p className="font-semibold mb-1">{t(lang, '从中国发货，请预留配送时间', 'Shipping from China — please allow delivery time')}</p>
                    {(lang === 'zh' ? SHIPPING_POLICY.linesCn : SHIPPING_POLICY.linesEn).map((l) => <p key={l}>· {l}</p>)}
                    {lang === 'bi' && SHIPPING_POLICY.linesCn.map((l) => <p key={l}>· {l}</p>)}
                    <p>· {t(lang, '付款后缺货全额退款；破损拍照联系我们补发或退款。', 'Full refund if out of stock after payment. Broken on arrival? Send a photo and we replace or refund.')}</p>
                    <p className="mt-1 text-sky-700">{t(lang, '付款后 2–3 个工作日发出，美国约 7–12 个工作日送达，单号可在「我的订单」跟踪。', 'Ships in 2–3 business days; US delivery in about 7–12 business days. Track anytime under My Orders.')}</p>
                  </div>
                  <PayPalCheckoutButton
                    totalCny={payTotalCny}
                    totalUsd={payTotalUsd}
                    forceFreeShipping={couponFreeShip || testOnly}
                    description={`UNIO AROMA - ${directItems.map((i) => i.en || i.cn).join(', ')}`.slice(0, 120)}
                    onSuccess={handlePayPalSuccess}
                    onError={(msg) => { setPaypalError(msg); track('paypal_error', { qty: directItems.reduce((a, i) => a + i.qty, 0), valueUsd: directUsd }); }}
                  />
                  {paypalError && <p className="text-center text-[11px] text-red-500">{paypalError}</p>}
                  </>
                  )}
                </div>
              </>
            )}

            {step === 'done' && lastOrder && (
              <div className="flex-1 overflow-y-auto px-5 py-6">
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 18 }}
                  className="text-center py-4"
                >
                  <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto mb-4">
                    <CheckCircle2 size={32} className="text-emerald-500" />
                  </div>
                  <h4 className="font-serif text-xl font-bold text-[#2D2D2A]">{t(lang, '订单提交成功', 'Order confirmed')}</h4>
                  <p className="text-xs text-slate-400 mt-1">{t(lang, `订单号 ${lastOrder.id} · 状态：${orderStatusLabel[lastOrder.status] || '待处理'}`, `Order ${lastOrder.id} · Status: ${orderStatusLabel[lastOrder.status] || 'Pending'}`)}</p>
                  <div className="mt-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-700 text-left leading-relaxed">
                    {lastOrder.note?.includes('线下支付待核销')
                      ? '线下支付订单已提交——客服会通过您留下的联系方式确认付款与收货地址，到账核销后发货。微信/支付宝即将开通，敬请期待。'
                      : lastOrder.note?.includes('PayPal 已付款')
                      ? t(lang, '付款已确认——订单从中国发出：2–3 个工作日内配货发货，美国约 7–12 个工作日送达。物流单号会更新到「我的档案 → 我的订单」，可随时跟踪进度。', 'Payment confirmed — your order ships from China in 2–3 business days, with US delivery in about 7–12 business days. Tracking will appear under My Profile → My Orders. Thank you for your patience with international shipping.')
                      : t(lang, '到货提醒已登记——补货后我们会第一时间联系您，确认后再付款。', 'Waitlist confirmed — we will contact you first when it is back in stock; you pay only after confirming.')}
                  </div>
                  <div className="mt-4 bg-white rounded-xl border border-[#d2c4ad]/20 p-3 text-left space-y-1.5">
                    {lastOrder.items.map((i) => (
                      <div key={i.code} className="flex justify-between text-xs">
                        <span className="text-slate-500">{lang === 'en' ? (i.en || i.cn) : i.cn} × {i.qty}</span>
                        <span className="font-medium">{currency === 'USD' ? `$${(unitUsd(i) * i.qty).toFixed(2).replace(/\.00$/, '')}` : i.price}</span>
                      </div>
                    ))}
                    <div className="flex justify-between text-sm pt-1.5 border-t border-[#d2c4ad]/15">
                      <span className="text-slate-500">{t(lang, '合计', 'Total')}</span>
                      <span className="font-bold text-[#D75437]">{displayTotal(lastOrder.items as CartItem[], lastOrder.totalPrice)}</span>
                    </div>
                  </div>

                  {/* 移除心愿单询问 */}
                  {wishlistCodes.length > 0 && (
                    <label className="mt-4 flex items-center gap-2 justify-center text-xs text-slate-500 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={removeFromWishlist}
                        onChange={(e) => setRemoveFromWishlist(e.target.checked)}
                        className="accent-[#D75437]"
                      />
                      {t(lang, '同时从心愿单移除已下单产品', 'Also remove ordered items from my wishlist')}
                    </label>
                  )}

                  <div className="mt-4 rounded-xl bg-gradient-to-r from-[#2c2a26] to-[#16211b] p-4 text-left">
                    <p className="text-xs font-semibold text-[#d2c4ad] flex items-center gap-1.5 mb-2">
                      <MessageCircle size={13} /> {t(lang, '快捷咨询 · 线下体验店', 'Questions? Visit us in store')}
                    </p>
                    {offlineLocations.map((loc) => (
                      <button
                        key={loc.city}
                        onClick={() => copyLocation(loc.city, loc.address)}
                        className="w-full text-left text-[11px] text-[#b4aca2] hover:text-white hover:bg-white/5 rounded-lg px-2 py-1.5 transition-colors flex items-center justify-between group"
                      >
                        <span className="truncate">
                          <span className="text-[#f6f2eb] font-medium">{lang === 'en' ? (OFFLINE_EN[loc.city]?.city || loc.city) : loc.city}</span> · {lang === 'en' ? (OFFLINE_EN[loc.city]?.address || loc.address) : loc.address}
                        </span>
                        {copiedCity === loc.city ? (
                          <ClipboardCheck size={12} className="text-emerald-400 flex-shrink-0" />
                        ) : (
                          <Copy size={12} className="opacity-0 group-hover:opacity-60 flex-shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => { setStep('cart'); onClose(); }}
                    className="mt-5 w-full py-2.5 rounded-xl bg-gradient-to-r from-[#D75437] to-[#c4452a] text-white text-sm font-semibold hover:shadow-lg transition-all"
                  >
                    {t(lang, '完成', 'Done')}
                  </button>
                </motion.div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

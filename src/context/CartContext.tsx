import React, { createContext, useContext, useState, useEffect } from 'react';
import { CartItem, Order, OrderStatus } from '../types';
import { supabase } from '../lib/supabase';
import { track } from '../lib/track';
import { parseCnyPrice } from '../lib/useCurrency';
import { recordCommission } from '../lib/distribution';
import { redeemCoupon } from '../lib/coupons';

/**
 * 购物车与订单管理（CartContext）
 * 状态流转：pending (待处理) → paid (已核销) → prepared (待配货) → shipped (已发货) → delivered (已收货) → cancelled (已取消)
 * 数据持久化：localStorage（对接真实数据库时在 setOrders 处增加 API 请求）
 */
const CART_KEY = 'unio_cart_v1';
const ORDERS_KEY = 'unio_orders_v1';

interface CartContextValue {
  cart: CartItem[];
  addToCart: (item: CartItem) => void;
  removeFromCart: (code: string, price?: string) => void;
  updateQty: (code: string, qty: number, price?: string) => void;
  clearCart: () => void;
  cartTotal: number;
  orders: Order[];
  submitOrder: (wechatId: string, items?: CartItem[], note?: string, discount?: number, meta?: { currency?: 'USD' | 'CNY'; market?: 'US' | 'CN'; paymentMethod?: 'paypal' | 'offline' | 'waitlist'; channel?: 'retail' | 'affiliate' | 'wholesale'; affiliateCode?: string; wholesaleCode?: string; couponCode?: string; couponDiscount?: number; couponSubtotal?: number; couponShippingSaved?: number; shippingFee?: number; revenueAmount?: number; totalOverrideCny?: number }) => Order | null;
  updateOrderStatus: (orderId: string, status: OrderStatus, trackingNumber?: string) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch (e) {
    console.error(`Failed to load ${key}`, e);
    return fallback;
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>(() => loadJSON<CartItem[]>(CART_KEY, []).filter((i) => i && i.code && parseCnyPrice(i.price) > 0 && i.qty > 0));
  const [orders, setOrders] = useState<Order[]>(() => loadJSON<Order[]>(ORDERS_KEY, []));

  useEffect(() => {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) { console.error(e); }
  }, [cart]);

  useEffect(() => {
    try { localStorage.setItem(ORDERS_KEY, JSON.stringify(orders)); } catch (e) { console.error(e); }
  }, [orders]);

  // 跨设备同步：启动时从 Supabase orders 表拉取（仅登录用户拉自己的订单——未登录不拉取，隐私保护）
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { data: sess } = await supabase.auth.getSession();
        const uid = sess?.session?.user?.id;
        if (!uid) return; // 未登录：不拉取 DB 订单（本地 + 示例展示）
        let query = supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(100);
        const { data, error } = await query;
        if (error || !data || data.length === 0) return;
        const mine = Array.isArray(data) ? data.filter((r: any) => !r.user_id || r.user_id === uid) : [];
        const dbOrders: Order[] = mine.map((r: any) => ({
          id: r.id,
          items: Array.isArray(r.items) ? r.items : [],
          totalPrice: Number(r.total_price || 0),
          wechatId: r.wechat_id || '',
          status: (r.status || 'pending') as OrderStatus,
          trackingNumber: r.tracking_number || undefined,
          note: r.note || undefined,
          currency: r.currency || undefined,
          createdAt: r.created_at || new Date().toISOString(),
        }));
        if (mounted) {
          // DB 优先 + localStorage 补充（未入库的本地订单）
          setOrders((prev) => {
            const dbIds = new Set(dbOrders.map((o) => o.id));
            return [...dbOrders, ...prev.filter((o) => !dbIds.has(o.id))];
          });
        }
      } catch (e) {
        console.warn('orders DB sync skipped (table may not exist yet):', (e as any)?.message || e);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const addToCart = (item: CartItem) => {
    // 无价/价格串损坏绝不入车（防 $1 误售与合计崩溃）
    if (!item?.code || parseCnyPrice(item.price) <= 0) return;
    track('add_to_cart', { productCode: item.code, qty: item.qty });
    setCart((prev) => {
      // 同一产品不同规格（价格）视为不同条目
      const existing = prev.find((i) => i.code === item.code && i.price === item.price);
      if (existing) {
        return prev.map((i) =>
          i.code === item.code && i.price === item.price ? { ...i, qty: i.qty + item.qty } : i
        );
      }
      return [...prev, item];
    });
  };

  const removeFromCart = (code: string, price?: string) => {
    setCart((prev) => prev.filter((i) => !(i.code === code && (price === undefined || i.price === price))));
  };

  const updateQty = (code: string, qty: number, price?: string) => {
    const match = (i: CartItem) => i.code === code && (price === undefined || i.price === price);
    setCart((prev) =>
      qty <= 0 ? prev.filter((i) => !match(i)) : prev.map((i) => (match(i) ? { ...i, qty } : i))
    );
  };

  const clearCart = () => setCart([]);

  const cartTotal = cart.reduce((sum, i) => {
    const price = parseCnyPrice(i.price);
    return sum + price * i.qty;
  }, 0);

  const submitOrder = (wechatId: string, items?: CartItem[], note?: string, discount?: number, meta?: { currency?: 'USD' | 'CNY'; market?: 'US' | 'CN'; paymentMethod?: 'paypal' | 'offline' | 'waitlist'; channel?: 'retail' | 'affiliate' | 'wholesale'; affiliateCode?: string; wholesaleCode?: string; couponCode?: string; couponDiscount?: number; couponSubtotal?: number; couponShippingSaved?: number; shippingFee?: number; revenueAmount?: number; totalOverrideCny?: number }): Order | null => {
    // 支持直接传入 items 提交（心愿单直提模式，不经购物车）；缺省用购物车
    const submitItems = items ?? cart;
    if (submitItems.length === 0) return null;
    const total = submitItems.reduce((sum, i) => {
      const price = parseCnyPrice(i.price);
      return sum + price * i.qty;
    }, 0);
    // 会员折扣：总价 × 折扣系数（默认 1.0 原价）
    const finalTotal = meta?.totalOverrideCny != null ? meta.totalOverrideCny
      : discount !== undefined && discount > 0 && discount < 1 ? total * discount : total;
    const order: Order = {
      id: 'UO-' + Date.now().toString().slice(-8) + Math.floor(Math.random() * 90 + 10),
      items: submitItems,
      totalPrice: finalTotal,
      wechatId,
      status: 'pending',
      note,
      // 双市场：下单瞬间锁定市场与成交币种，事后切换/改价不影响本单
      currency: meta?.currency,
      market: meta?.market,
      paymentMethod: meta?.paymentMethod,
      channel: meta?.channel || 'retail',
      affiliateCode: meta?.channel === 'affiliate' ? meta?.affiliateCode : undefined,
      wholesaleCode: meta?.channel === 'wholesale' ? meta?.wholesaleCode : undefined,
      couponCode: meta?.couponCode,
      couponDiscount: meta?.couponDiscount,
      shippingFee: meta?.shippingFee,
      revenueAmount: meta?.revenueAmount,
      createdAt: new Date().toISOString(),
    };
    setOrders((prev) => [order, ...prev]);
    if (!items) setCart([]);
    // 跨设备同步：写入 Supabase orders 表（失败自动降级——本地继续可用）
    // 登录用户订单直接带 user_id 入库（RLS orders_own_select 只读自己的订单）
    (async () => {
      try {
        const { data: sess } = await supabase.auth.getSession();
        const uid = sess?.session?.user?.id || null;
        const baseRow = {
          id: order.id,
          items: order.items,
          total_price: order.totalPrice,
          wechat_id: order.wechatId,
          status: order.status,
          tracking_number: order.trackingNumber || null,
          note: order.note || null,
          currency: order.currency || null,
          user_id: uid,
        };
        // 分销归因列（migration 20261229020000）；未执行时降级重试不带新列
        let { error } = await supabase.from('orders').insert({
          ...baseRow,
          channel: order.channel || 'retail',
          affiliate_code: order.affiliateCode || null,
          wholesale_code: order.wholesaleCode || null,
          coupon_code: order.couponCode || null,
          coupon_discount: order.couponDiscount || 0,
          shipping_fee: order.shippingFee ?? null,
          revenue_amount: order.revenueAmount ?? null,
        });
        if (error) {
          const retry = await supabase.from('orders').insert({
            ...baseRow,
            channel: order.channel || 'retail',
            affiliate_code: order.affiliateCode || null,
            wholesale_code: order.wholesaleCode || null,
          });
          error = retry.error;
          if (error) {
            const retry2 = await supabase.from('orders').insert(baseRow);
            error = retry2.error;
          }
        }
        if (error) console.warn('orders insert skipped:', error.message);
        // 联盟单佣金落账（一单一条；批发单不计佣，服务端再校验）
        if (!error && order.channel === 'affiliate' && order.affiliateCode
            && order.paymentMethod !== 'waitlist') {
          await recordCommission(order.id, order.affiliateCode, order.wechatId);
        }
        // 优惠券核销落账（一单一券，服务端复算；批发单前端已拦截不可用券）
        if (!error && meta?.couponCode && order.paymentMethod !== 'waitlist'
            && (order.currency === 'USD' || order.currency === 'CNY')) {
          await redeemCoupon({
            code: meta.couponCode, orderId: order.id, contact: order.wechatId,
            currency: order.currency, subtotal: meta.couponSubtotal || 0,
            shippingSaved: meta.couponShippingSaved || 0,
          });
        }
      } catch (e) {
        console.warn('orders insert skipped:', (e as any)?.message || e);
      }
    })();
    return order;
  };

  // 合法状态流转表（文档 Roadmap：禁止跳级，如 pending 不可直跳 delivered）
  const ALLOWED_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
    pending: ['paid', 'cancelled'],
    paid: ['prepared', 'cancelled'],
    prepared: ['shipped', 'cancelled'],
    shipped: ['delivered'],
    delivered: [],
    cancelled: [],
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus, trackingNumber?: string) => {
    // 流转校验：仅允许合法路径（pending→paid→prepared→shipped→delivered）
    const target = orders.find((o) => o.id === orderId);
    if (target && target.status !== status) {
      const allowed = ALLOWED_TRANSITIONS[target.status] || [];
      if (!allowed.includes(status)) {
        console.warn(`订单状态流转被拒绝: ${target.status} → ${status}（合法: ${allowed.join(', ')}）`);
        return false;
      }
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status, trackingNumber: trackingNumber ?? o.trackingNumber } : o))
    );
    // 跨设备同步：更新 Supabase orders 表（表不存在/失败自动降级）
    try {
      supabase.from('orders').update({
        status,
        tracking_number: trackingNumber ?? undefined,
      }).eq('id', orderId).then(({ error }) => {
        if (error) console.warn('orders update skipped:', error.message);
      });
    } catch (e) {
      console.warn('orders update skipped:', (e as any)?.message || e);
    }
  };

  return (
    <CartContext.Provider
      value={{ cart, addToCart, removeFromCart, updateQty, clearCart, cartTotal, orders, submitOrder, updateOrderStatus }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}

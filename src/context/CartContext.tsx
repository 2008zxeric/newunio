import React, { createContext, useContext, useState, useEffect } from 'react';
import { CartItem, Order, OrderStatus } from '../types';
import { supabase } from '../lib/supabase';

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
  submitOrder: (wechatId: string, items?: CartItem[], note?: string, discount?: number) => Order | null;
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
  const [cart, setCart] = useState<CartItem[]>(() => loadJSON<CartItem[]>(CART_KEY, []));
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
    const price = parseFloat(i.price.replace(/[¥,￥\s]/g, '')) || 0;
    return sum + price * i.qty;
  }, 0);

  const submitOrder = (wechatId: string, items?: CartItem[], note?: string, discount?: number): Order | null => {
    // 支持直接传入 items 提交（心愿单直提模式，不经购物车）；缺省用购物车
    const submitItems = items ?? cart;
    if (submitItems.length === 0) return null;
    const total = submitItems.reduce((sum, i) => {
      const price = parseFloat(i.price.replace(/[¥,￥\s]/g, '')) || 0;
      return sum + price * i.qty;
    }, 0);
    // 会员折扣：总价 × 折扣系数（默认 1.0 原价）
    const finalTotal = discount !== undefined && discount > 0 && discount < 1 ? total * discount : total;
    const order: Order = {
      id: 'UO-' + Date.now().toString().slice(-8),
      items: submitItems,
      totalPrice: finalTotal,
      wechatId,
      status: 'pending',
      note,
      createdAt: new Date().toISOString(),
    };
    setOrders((prev) => [order, ...prev]);
    if (!items) setCart([]);
    // 跨设备同步：写入 Supabase orders 表（表不存在/失败自动降级——本地继续可用）
    try {
      supabase.from('orders').insert({
        id: order.id,
        items: order.items,
        total_price: order.totalPrice,
        wechat_id: order.wechatId,
        status: order.status,
        tracking_number: order.trackingNumber || null,
        note: order.note || null,
      }).then(async ({ error }) => {
        if (error) {
          console.warn('orders insert skipped:', error.message);
          return;
        }
        // 登录用户：订单绑定 user_id（列存在时生效——Auth 鉴权/跨设备隔离）
        try {
          const { data: sess } = await supabase.auth.getSession();
          const uid = sess?.session?.user?.id;
          if (uid) {
            const { error: upErr } = await supabase.from('orders').update({ user_id: uid }).eq('id', order.id);
            if (upErr) console.warn('orders user bind skipped (user_id column may not exist):', upErr.message);
          }
        } catch (e) {
          console.warn('orders user bind skipped:', (e as any)?.message || e);
        }
      });
    } catch (e) {
      console.warn('orders insert skipped:', (e as any)?.message || e);
    }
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

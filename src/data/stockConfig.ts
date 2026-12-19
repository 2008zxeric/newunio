/**
 * 后台库存开关（Stock Config）—— Phase 2（2026-12-17）
 *
 * 数据来源：Supabase site_config（key='stock_overrides', value={code: 件数}）
 * 覆盖 commerce.ts 的代码默认值（默认 1 件 / CURATED status）。
 * 0 = 售罄只接受到货提醒；1 = 现货 1 件；>1 = 现货多件。
 * 前台：loadStockOverrides() 拉取后注入 commerce 运行时表，
 * useStockVersion() 让已挂载组件在覆盖到达后重渲染。
 * 后台「库存开关」页保存时 upsert 到 site_config（管理员 RLS）。
 */
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { assertAdminPermission } from '../lib/auth';
import { setRuntimeStockOverrides, getStock } from './commerce';

export type StockOverrides = Record<string, number>;

function normalize(raw: any): StockOverrides {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: StockOverrides = {};
  for (const [code, v] of Object.entries(raw)) {
    const n = Number(v);
    if (typeof code === 'string' && code.trim() && Number.isFinite(n) && n >= 0) {
      out[code.trim()] = Math.floor(n);
    }
  }
  return out;
}

let cache: StockOverrides | null = null;
let inflight: Promise<StockOverrides> | null = null;
let version = 0;
const listeners = new Set<() => void>();

function apply(map: StockOverrides) {
  cache = map;
  setRuntimeStockOverrides(map);
  version += 1;
  listeners.forEach((fn) => fn());
}

/** 读取库存覆盖：失败静默回退空表（代码默认值）。结果进程内缓存。 */
export function loadStockOverrides(force = false): Promise<StockOverrides> {
  if (cache && !force) return Promise.resolve(cache);
  if (inflight && !force) return inflight;
  inflight = (async () => {
    try {
      const { data, error } = await supabase
        .from('site_config')
        .select('value')
        .eq('key', 'stock_overrides')
        .maybeSingle();
      if (!error && data) {
        const map = normalize((data as any).value);
        apply(map);
        return map;
      }
    } catch {
      /* 网络失败：静默回退代码默认值 */
    }
    if (!cache) apply({});
    return cache as StockOverrides;
  })();
  return inflight;
}

/** 后台严格读取：失败抛错，避免以空表整表保存冲掉已有覆盖。 */
export async function loadStockOverridesStrict(): Promise<StockOverrides> {
  const { data, error } = await supabase
    .from('site_config').select('value').eq('key', 'stock_overrides').maybeSingle();
  if (error) throw error;
  const map = normalize((data as any)?.value);
  apply(map);
  return map;
}

/** 保存库存覆盖（后台用，管理员登录态）。 */
export async function saveStockOverrides(map: StockOverrides): Promise<void> {
  assertAdminPermission('edit_inventory');
  const clean = normalize(map);
  const { error } = await supabase.from('site_config').upsert(
    { key: 'stock_overrides', value: clean, updated_at: new Date().toISOString() },
    { onConflict: 'key' }
  );
  if (error) throw error;
  apply(clean);
}

/**
 * 已付款订单自动扣库存（batch 3, 2026-12-17）。
 * 安全口径：PayPal 为纯前端 capture、无服务端验签，匿名触发扣减可被伪造
 * 订单刷空库存，故扣减只在管理员核销（订单状态→已付款）时触发。
 * 服务端 RPC apply_stock_decrement 以 order_id 为幂等键（stock_decrements
 * 台账），重复点击/重复核销只扣一次；以当前手动覆盖值为基数扣减，
 * 之后手动改库存不受影响；库存下限 0，永不为负。
 * default_stock 传当前 getStock（无覆盖时即代码默认值），服务端据此物化。
 */
export async function applyStockDecrement(
  orderId: string,
  items: { code: string; qty: number }[]
): Promise<{ applied: boolean; reason?: string }> {
  await loadStockOverrides(true);
  const payload = items
    .filter((i) => i.code && i.qty > 0)
    .map((i) => ({ code: i.code, qty: i.qty, default_stock: getStock(i.code) }));
  if (payload.length === 0) return { applied: false, reason: 'no_items' };
  const { data, error } = await supabase.rpc('apply_stock_decrement', {
    p_order_id: orderId,
    p_items: payload,
  });
  if (error) throw error;
  await loadStockOverrides(true);
  return (data as { applied: boolean; reason?: string }) || { applied: false };
}

/** 前台 hook：挂载时触发加载，覆盖到达后重渲染（getStock 读运行时表）。 */
export function useStockVersion(): number {
  const [v, setV] = useState(version);
  useEffect(() => {
    const fn = () => setV(version);
    listeners.add(fn);
    loadStockOverrides();
    return () => {
      listeners.delete(fn);
    };
  }, []);
  return v;
}

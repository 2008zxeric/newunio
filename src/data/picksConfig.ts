/**
 * 本月严选好物 · 统一选品配置（Monthly Picks Config）
 *
 * 两种来源打通为一条 codes 名单，顺序即展示顺序（NO.1 在最前）：
 *  1. 已有目录产品：224 款目录 code（如 Y-J-003），详情走 ProductDetailV2；
 *  2. 新临时好物：CURATED_PRODUCTS 的 YX- code（如 YX-INCENSE-001），
 *     详情走严选骨架（CuratedPavilion 内 DetailShell）。
 *
 * 数据来源优先级：
 *  Supabase site_config（key='monthly_picks', value={month,codes}）
 *  → 失败/表不存在/为空时静默回退 monthlyPicks.ts 静态值，不阻塞前台。
 * 后台 AdminConsole「本月严选」保存时 upsert 到 site_config。
 */
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { assertAdminPermission } from '../lib/auth';
import { MONTHLY_PICK_CODES, MONTHLY_PICKS_MONTH } from './monthlyPicks';
import { CURATED_PRODUCTS, CuratedProduct } from './commerce';
import { ALL_PRODUCTS } from './catalogData';
import { ProductItem } from '../types';

export interface PicksConfig {
  month: string; // 'YYYY-MM'
  codes: string[]; // 目录 code 与 YX- code 可混排，顺序即展示顺序
}

export const MAX_PICKS = 12;

export const STATIC_PICKS: PicksConfig = {
  month: MONTHLY_PICKS_MONTH,
  codes: [...MONTHLY_PICK_CODES],
};

export const isCuratedCode = (code: string) => code.startsWith('YX-');

function normalize(raw: any): PicksConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const codes = Array.isArray(raw.codes)
    ? raw.codes.filter((c: any) => typeof c === 'string' && c.trim()).map((c: string) => c.trim())
    : [];
  if (!codes.length) return null;
  return {
    month: typeof raw.month === 'string' && raw.month ? raw.month : STATIC_PICKS.month,
    codes: [...new Set<string>(codes)].slice(0, MAX_PICKS),
  };
}

let cache: PicksConfig | null = null;
let inflight: Promise<PicksConfig> | null = null;

/** 读取选品配置：Supabase 优先，任何失败静默回退静态值。结果进程内缓存。 */
export function loadPicks(force = false): Promise<PicksConfig> {
  if (cache && !force) return Promise.resolve(cache);
  if (inflight && !force) return inflight;
  inflight = (async () => {
    try {
      const { data, error } = await supabase
        .from('site_config')
        .select('value')
        .eq('key', 'monthly_picks')
        .maybeSingle();
      if (!error && data) {
        const cfg = normalize((data as any).value);
        if (cfg) {
          cache = cfg;
          return cfg;
        }
      }
    } catch {
      /* 表不存在/网络失败：静默回退 */
    }
    cache = STATIC_PICKS;
    return STATIC_PICKS;
  })();
  return inflight;
}

/** 保存选品配置（后台用）。表不存在时抛错，由调用方提示建表 SQL。 */
export async function savePicks(config: PicksConfig): Promise<void> {
  assertAdminPermission('edit_recommends');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(config.month || '')) {
    throw new Error('月份格式应为 YYYY-MM（月份 01-12），如 2026-12');
  }
  const cfg = normalize(config);
  if (!cfg) throw new Error('选品名单为空，未保存');
  const { error } = await supabase.from('site_config').upsert(
    { key: 'monthly_picks', value: cfg, updated_at: new Date().toISOString() },
    { onConflict: 'key' }
  );
  if (error) throw error;
  cache = cfg;
}

/**
 * React hook：初始静态值避免闪烁，挂载后异步换成 Supabase 配置。
 * 首页 / 频道 / App 详情 V2 判定共用，保证三处名单一致。
 */
export function usePicks(): PicksConfig {
  const [picks, setPicks] = useState<PicksConfig>(cache ?? STATIC_PICKS);
  useEffect(() => {
    let mounted = true;
    loadPicks().then((cfg) => {
      if (mounted) setPicks(cfg);
    });
    return () => {
      mounted = false;
    };
  }, []);
  return picks;
}

/** 一条选品解析结果：目录产品或严选好物，二选一。 */
export type ResolvedPick =
  | { kind: 'catalog'; code: string; product: ProductItem }
  | { kind: 'curated'; code: string; product: CuratedProduct };

/**
 * 按 codes 顺序解析为可渲染条目。目录产品优先用传入的 products
 * （首页为 Supabase 合并数据），缺省用静态 ALL_PRODUCTS；解析不到的 code 跳过。
 */
export function resolvePicks(codes: string[], products?: ProductItem[]): ResolvedPick[] {
  const pool = products && products.length ? products : ALL_PRODUCTS;
  const out: ResolvedPick[] = [];
  for (const code of codes) {
    if (isCuratedCode(code)) {
      const p = CURATED_PRODUCTS.find((x) => x.code === code);
      if (p) out.push({ kind: 'curated', code, product: p });
    } else {
      const p = pool.find((x) => x.code === code) || ALL_PRODUCTS.find((x) => x.code === code);
      if (p) out.push({ kind: 'catalog', code, product: p });
    }
  }
  return out;
}

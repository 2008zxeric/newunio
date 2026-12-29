// 后台数据层 SWR 缓存（性能第二轮）
// - 5 分钟内新鲜：直接返回缓存，零请求（切 Tab/切页面不重复全量拉取）
// - 5–30 分钟陈旧：先返回缓存渲染，后台刷新并派发事件，页面无感更新
// - 并发去重：同一 key 同时只发一个请求
// - 写操作后按前缀失效（invalidateAdminCache），保证改完看到新数据
type Entry = { data: unknown; ts: number; promise?: Promise<unknown> };
const store = new Map<string, Entry>();
export const ADMIN_CACHE_EVENT = 'unio:admin-cache-updated';
const FRESH_MS = 5 * 60 * 1000;
const STALE_MS = 30 * 60 * 1000;

export function peekAdminCache<T>(key: string): T | undefined {
  const e = store.get(key);
  if (e && Date.now() - e.ts < STALE_MS) return e.data as T;
  return undefined;
}

export function invalidateAdminCache(prefix?: string) {
  if (!prefix) { store.clear(); return; }
  for (const k of [...store.keys()]) if (k.startsWith(prefix)) store.delete(k);
}

export async function swrFetch<T>(key: string, fetcher: () => Promise<T>, force = false): Promise<T> {
  const now = Date.now();
  const e = store.get(key);
  if (!force && e && now - e.ts < FRESH_MS) return e.data as T;
  if (!force && e && now - e.ts < STALE_MS) {
    if (!e.promise) {
      e.promise = fetcher().then((data) => {
        store.set(key, { data, ts: Date.now() });
        window.dispatchEvent(new CustomEvent(ADMIN_CACHE_EVENT, { detail: { key } }));
        return data;
      }).catch(() => e.data).finally(() => { const cur = store.get(key); if (cur) cur.promise = undefined; });
    }
    return e.data as T;
  }
  if (e?.promise && !force) return e.promise as Promise<T>;
  const promise = fetcher().then((data) => {
    store.set(key, { data, ts: Date.now() });
    return data;
  }).catch((err) => {
    const cur = store.get(key);
    if (cur) cur.promise = undefined;
    throw err;
  });
  store.set(key, { data: e?.data, ts: e?.ts ?? 0, promise });
  return promise;
}

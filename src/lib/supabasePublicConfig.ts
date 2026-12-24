// Supabase 前端公开配置（单一来源，前台手写 REST 与 supabase-js 共用）。
//
// publishable key 本就公开（随每个访客浏览器下发），安全边界是 RLS 策略。
// 它不是 JWT：只能放在 `apikey` 请求头，绝不能放进 Authorization: Bearer
//（Authorization 只留给 Supabase Auth 登录后的用户 JWT）。
// NEVER put a service_role / secret key here or anywhere in frontend code.
//
// 环境变量优先：VITE_SUPABASE_PUBLISHABLE_KEY；兼容旧名
// VITE_SUPABASE_ANON_KEY，但仅接受 sb_publishable_ 开头的新值——
// 若部署环境里还残留 legacy anon JWT，忽略它并回退到下方生产公开标识，
// 避免 legacy keys 停用后站点被旧变量拖死。
const FALLBACK_PUBLISHABLE_KEY =
  'sb_publishable_FRMZij107zBOLw-13hnDkQ_pMGG6jWc';

function pickPublishableKey(): string {
  const candidates = [
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    import.meta.env.VITE_SUPABASE_ANON_KEY,
  ];
  for (const value of candidates) {
    if (typeof value === 'string' && value.startsWith('sb_publishable_')) {
      return value;
    }
  }
  return FALLBACK_PUBLISHABLE_KEY;
}

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ||
  'https://xuicjydgtoltdhkbqoju.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY = pickPublishableKey();

import { createClient } from '@supabase/supabase-js';
import {
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
} from './supabasePublicConfig';

// publishable key 本就公开，RLS 策略才是访问边界；管理员登录后
// supabase-js 会自动在 Authorization 头带用户 JWT，与 apikey 分开。
// NEVER put a service_role / secret key here or anywhere in frontend code.
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

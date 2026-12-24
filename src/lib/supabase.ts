import { createClient } from '@supabase/supabase-js';

// The anon key is public by design (it ships in every visitor's browser);
// row-level security policies are the actual access boundary.
// Values can be overridden per-environment via Vercel env vars; the
// fallbacks below are the production project's public identifiers so the
// site keeps working before those vars are configured.
// NEVER put a service_role / secret key here or anywhere in frontend code.
const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://xuicjydgtoltdhkbqoju.supabase.co';
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh1aWNqeWRndG9sdGRoa2Jxb2p1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU1MzI2NjgsImV4cCI6MjA5MTEwODY2OH0.7E-VPqi7m9WbCWw96jbEeVdVBVrwubIjAGEB-_MV5ng';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

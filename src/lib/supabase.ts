import { createClient } from '@supabase/supabase-js';
import { isDemoMode } from './demoMode';
import { demoSupabase } from './demoSupabase';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'sua_url_aqui';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sua_anon_key_aqui';

const realSupabase = createClient(supabaseUrl, supabaseAnonKey);

export const supabase: any = new Proxy(realSupabase, {
  get(_target, prop) {
    const client = isDemoMode() ? demoSupabase : realSupabase;
    const value = (client as any)[prop];
    if (typeof value === 'function') {
      return value.bind(client);
    }
    return value;
  },
});

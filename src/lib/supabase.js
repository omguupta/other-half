import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL || 'https://rrznfimuzgqzzzofyqfn.supabase.co';
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_Hxr-HOoGxfoGFD8e_43yoQ_oGbTpuUo';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

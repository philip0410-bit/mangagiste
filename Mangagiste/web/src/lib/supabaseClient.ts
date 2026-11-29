import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://xzwzyncfnhkdgyrrlfxn.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_AL-s7JM9jwfnlCvDWAFUsA_0VffZgVT';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

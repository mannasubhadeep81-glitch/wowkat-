import { createClient } from "https://esm.sh/@supabase/supabase-js@2.90.1";
const SUPABASE_URL = "https://jpfjgwkfxvpuhmvvqhjo.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_pLzfzc9Mx2oqKG070dmSUA_HWmNev8e";
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});

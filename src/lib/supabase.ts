import { createClient } from "@supabase/supabase-js";

// The project uses the owner's own Supabase. The publishable key is safe in browser code;
// the literals are a fallback so the app works without environment variables.
const URL_RESPALDO = "https://warixlpbwozqospgieui.supabase.co";
const CLAVE_RESPALDO = "sb_publishable_nlFsuQs0qzfPmm_k5uVCag_iYUL9T0S";

const url = (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) || URL_RESPALDO;
const clave =
  (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) || CLAVE_RESPALDO;

const enNavegador = typeof window !== "undefined";

export const supabase = createClient(url, clave, {
  auth: {
    persistSession: enNavegador,
    autoRefreshToken: enNavegador,
    detectSessionInUrl: enNavegador,
  },
});

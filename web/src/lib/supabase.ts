import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Solo la URL y la clave publicable (pensada para el navegador). Lo que se puede leer lo decide el RLS.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let client: SupabaseClient | null = null;

/** Cliente del navegador; null si la web se ha construido sin las variables (se queda en modo demostración). */
export function supabase(): SupabaseClient | null {
  if (!url || !key) return null;
  client ??= createClient(url, key, { auth: { persistSession: false } });
  return client;
}

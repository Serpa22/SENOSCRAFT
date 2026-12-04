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

let admin: SupabaseClient | null = null;

/** Cliente del panel de administración: guarda la sesión del admin en este navegador. La web pública nunca lo usa. */
export function adminClient(): SupabaseClient | null {
  if (!url || !key) return null;
  admin ??= createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "senos-admin" } });
  return admin;
}

export const MEDIA_BASE = `${url ?? ""}/storage/v1/object/public/media/`;

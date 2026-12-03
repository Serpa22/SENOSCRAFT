// Edge Function `ingest`: recibe los eventos del puente SenosBridge.
// Autenticación propia (HMAC-SHA256 + marca de tiempo), por eso se despliega con verify_jwt = false.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { rateLimited, verify } from "./core.ts";

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "método no permitido" });
  if (rateLimited(Date.now())) return json(429, { ok: false, error: "demasiadas peticiones" });

  const body = await req.text();
  const verdict = await verify(
    Deno.env.get("INGEST_SECRET") ?? "",
    req.headers.get("x-senos-timestamp"),
    req.headers.get("x-senos-signature"),
    body,
  );
  if (!verdict.ok) return json(verdict.status, { ok: false, error: verdict.error });

  const { data, error } = await supabase.rpc("ingest_batch", { p_batch: verdict.batch });
  if (error) {
    console.error("ingest_batch", error.message);
    return json(500, { ok: false, error: "error de base de datos" });
  }
  return json(200, data);
});

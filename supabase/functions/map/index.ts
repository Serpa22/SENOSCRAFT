// Edge Function `map`: recibe la imagen cenital del día desde el puente y la guarda para publicarla con retraso.
// Misma autenticación que `ingest` (HMAC-SHA256 + marca de tiempo), por eso se despliega con verify_jwt = false.
// La firma cubre la imagen (su SHA-256) y los metadatos: nadie puede cambiar ni una cosa ni la otra por el camino.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const MAX_BYTES = 8_000_000;
const MAX_SKEW_MS = 5 * 60 * 1000;
const BUCKET = "maps";
const DIMENSIONS = new Set(["overworld", "the_nether", "the_end"]);
const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

type Meta = { day: string; dimension: string; width: number; height: number; origin_x: number; origin_z: number; blocks_per_px: number };
function parseMeta(raw: string | null): Meta | null {
  if (!raw || raw.length > 500) return null;
  try {
    const m = JSON.parse(raw) as Meta;
    const int = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
    if (typeof m.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(m.day) || Number.isNaN(Date.parse(m.day))) return null;
    if (!DIMENSIONS.has(m.dimension)) return null;
    if (!int(m.width, 1, 4096) || !int(m.height, 1, 4096) || !int(m.blocks_per_px, 1, 64)) return null;
    if (!int(m.origin_x, -30_000_000, 30_000_000) || !int(m.origin_z, -30_000_000, 30_000_000)) return null;
    return m;
  } catch {
    return null;
  }
}

let last = 0;
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "método no permitido" });
  const secret = Deno.env.get("INGEST_SECRET") ?? "";
  if (!secret) return json(500, { ok: false, error: "servidor sin secreto configurado" });
  const ts = req.headers.get("x-senos-timestamp"), signature = req.headers.get("x-senos-signature");
  const rawMeta = req.headers.get("x-senos-meta");
  if (!ts || !signature || !rawMeta) return json(401, { ok: false, error: "falta la firma" });
  if (!Number.isFinite(Number(ts)) || Math.abs(Date.now() - Number(ts)) > MAX_SKEW_MS) return json(401, { ok: false, error: "marca de tiempo caducada" });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return json(413, { ok: false, error: "imagen demasiado grande" });

  const body = new Uint8Array(await req.arrayBuffer());
  if (body.length > MAX_BYTES) return json(413, { ok: false, error: "imagen demasiado grande" });
  const digest = hex(await crypto.subtle.digest("SHA-256", body));
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = hex(await crypto.subtle.sign("HMAC", key, enc.encode(`${ts}.${digest}.${rawMeta}`)));
  if (!safeEqual(expected, signature.toLowerCase())) return json(401, { ok: false, error: "firma incorrecta" });

  // Con la firma ya comprobada: como mucho una imagen cada 20 s.
  if (Date.now() - last < 20_000) return json(429, { ok: false, error: "demasiadas peticiones" });
  last = Date.now();

  const meta = parseMeta(rawMeta);
  if (!meta) return json(400, { ok: false, error: "metadatos inválidos" });
  // Tiene que ser un PNG de verdad y del tamaño que dice
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const view = new DataView(body.buffer);
  if (body.length < 33 || png.some((b, i) => body[i] !== b) || view.getUint32(16) !== meta.width || view.getUint32(20) !== meta.height) {
    return json(400, { ok: false, error: "la imagen no es un PNG válido" });
  }

  const { data: edition } = await supabase.from("editions").select("id, slug").eq("status", "active").maybeSingle();
  if (!edition) return json(409, { ok: false, error: "no hay edición activa" });

  const { data: prev } = await supabase.from("map_snapshots").select("id, image_path, publish_at")
    .eq("edition_id", edition.id).eq("day", meta.day).eq("dimension", meta.dimension).maybeSingle();
  const { data: delay } = await supabase.from("settings").select("value").eq("key", "map_delay_days").maybeSingle();
  const days = Math.min(30, Math.max(0, Number(delay?.value ?? 1) || 0));

  // Nombre imposible de adivinar: hasta que no se publica la fila, nadie conoce la dirección de la imagen.
  const path = `${edition.slug}/${meta.day}-${meta.dimension}-${crypto.randomUUID().replaceAll("-", "")}.png`;
  const up = await supabase.storage.from(BUCKET).upload(path, body, { contentType: "image/png", cacheControl: "31536000" });
  if (up.error) {
    console.error("storage", up.error.message);
    return json(500, { ok: false, error: "no se ha podido guardar la imagen" });
  }
  const row = {
    edition_id: edition.id, day: meta.day, dimension: meta.dimension, image_path: path,
    width: meta.width, height: meta.height, origin_x: meta.origin_x, origin_z: meta.origin_z, blocks_per_px: meta.blocks_per_px,
    // Si ya había captura de ese día, se respeta su fecha de publicación.
    publish_at: prev?.publish_at ?? new Date(Date.now() + days * 86_400_000).toISOString(),
  };
  const { error } = await supabase.from("map_snapshots").upsert(row, { onConflict: "edition_id,day,dimension" });
  if (error) {
    console.error("map_snapshots", error.message);
    await supabase.storage.from(BUCKET).remove([path]);
    return json(500, { ok: false, error: "error de base de datos" });
  }
  if (prev?.image_path) await supabase.storage.from(BUCKET).remove([prev.image_path]);
  return json(200, { ok: true, publish_at: row.publish_at });
});

// Núcleo de `ingest`: firma HMAC-SHA256 + marca de tiempo, límites y validación.
// Sin dependencias (solo Web Crypto), para que lo usen igual la Edge Function (Deno), el puente y las pruebas (Node).

export const MAX_BODY_BYTES = 1_000_000;
export const MAX_BATCH = 500;
export const MAX_SKEW_MS = 5 * 60 * 1000;

const ALLOWED_TYPES = new Set([
  "roster", "heartbeat", "ping", "bridge_error", "stats", "advancements", "gamemode",
  "death", "death_location", "join", "leave", "advancement",
]);

const enc = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sign(secret: string, timestamp: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", key, enc.encode(`${timestamp}.${body}`)));
}

/** Comparación en tiempo constante. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export type Verdict = { ok: true; batch: unknown[] } | { ok: false; status: number; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAME = /^[A-Za-z0-9_]{1,16}$/;

function validItem(it: unknown): string | null {
  if (typeof it !== "object" || it === null || Array.isArray(it)) return "elemento no es un objeto";
  const o = it as Record<string, unknown>;
  if (typeof o.type !== "string" || !ALLOWED_TYPES.has(o.type)) return "tipo no permitido";
  if (o.at !== undefined && (typeof o.at !== "string" || Number.isNaN(Date.parse(o.at)))) return "fecha inválida";
  if (o.key !== undefined && (typeof o.key !== "string" || o.key.length > 200)) return "clave inválida";
  if (o.uuid !== undefined && o.uuid !== null && (typeof o.uuid !== "string" || !UUID.test(o.uuid))) return "uuid inválido";
  if (o.name !== undefined && o.name !== null && (typeof o.name !== "string" || !NAME.test(o.name))) return "nombre inválido";
  for (const f of ["death_key", "killer", "weapon", "message_en", "message_es", "message"]) {
    if (o[f] !== undefined && o[f] !== null && (typeof o[f] !== "string" || (o[f] as string).length > 500)) return `${f} inválido`;
  }
  if (o.type === "gamemode" && (typeof o.uuid !== "string" || ![0, 1, 2, 3].includes(o.mode as number)
    || (o.alive !== undefined && o.alive !== null && typeof o.alive !== "boolean"))) return "modo de juego inválido";
  if (o.type === "roster") {
    if (!Array.isArray(o.players) || o.players.length > 200) return "roster inválido";
    for (const p of o.players as Record<string, unknown>[]) {
      if (typeof p?.uuid !== "string" || !UUID.test(p.uuid) || typeof p?.name !== "string" || !NAME.test(p.name)) return "jugador inválido";
    }
  }
  if (o.type === "heartbeat" && o.online !== undefined) {
    if (!Array.isArray(o.online) || o.online.length > 200) return "online inválido";
    for (const p of o.online as Record<string, unknown>[]) {
      if (typeof p?.uuid !== "string" || !UUID.test(p.uuid)) return "online inválido";
    }
  }
  return null;
}

/** Límite de peticiones en memoria (por instancia): ventana deslizante de un minuto. */
const hits: number[] = [];
export function rateLimited(now: number, maxPerMinute = 240): boolean {
  while (hits.length && hits[0] < now - 60_000) hits.shift();
  if (hits.length >= maxPerMinute) return true;
  hits.push(now);
  return false;
}

export async function verify(
  secret: string, timestamp: string | null, signature: string | null, body: string, now = Date.now(),
): Promise<Verdict> {
  if (!secret) return { ok: false, status: 500, error: "servidor sin secreto configurado" };
  if (!timestamp || !signature) return { ok: false, status: 401, error: "falta la firma" };
  if (enc.encode(body).length > MAX_BODY_BYTES) return { ok: false, status: 413, error: "cuerpo demasiado grande" };
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(now - ts) > MAX_SKEW_MS) return { ok: false, status: 401, error: "marca de tiempo caducada" };
  const expected = await sign(secret, timestamp, body);
  if (!safeEqual(expected, signature.toLowerCase())) return { ok: false, status: 401, error: "firma incorrecta" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return { ok: false, status: 400, error: "JSON inválido" };
  }
  const batch = (parsed as { batch?: unknown })?.batch;
  if (!Array.isArray(batch)) return { ok: false, status: 400, error: "falta batch" };
  if (batch.length === 0 || batch.length > MAX_BATCH) return { ok: false, status: 400, error: "tamaño de lote inválido" };
  for (const it of batch) {
    const err = validItem(it);
    if (err) return { ok: false, status: 400, error: err };
  }
  return { ok: true, batch };
}

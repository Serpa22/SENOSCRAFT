// SOLO PARA PRUEBAS LOCALES: imita la Edge Function `ingest` contra un PostgreSQL local.
// Usa exactamente el mismo núcleo de verificación (firma HMAC, límites, validación) que la función real.
import http from "node:http";
import pg from "pg";
import { rateLimited, verify } from "../../supabase/functions/ingest/core.ts";

const secret = process.env.INGEST_SECRET ?? "";
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? "postgres://postgres@localhost/senos" });
const port = Number(process.env.PORT ?? 8787);

http.createServer(async (req, res) => {
  const send = (status: number, body: unknown) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };
  if (req.method !== "POST") return send(405, { ok: false });
  if (rateLimited(Date.now())) return send(429, { ok: false, error: "demasiadas peticiones" });
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const body = Buffer.concat(chunks).toString("utf8");
  const verdict = await verify(secret, req.headers["x-senos-timestamp"] as string ?? null, req.headers["x-senos-signature"] as string ?? null, body);
  if (!verdict.ok) return send(verdict.status, { ok: false, error: verdict.error });
  try {
    const client = await pool.connect();
    try {
      await client.query("set role service_role");
      const r = await client.query("select public.ingest_batch($1::jsonb) as out", [JSON.stringify(verdict.batch)]);
      send(200, r.rows[0].out);
    } finally {
      await client.query("reset role").catch(() => {});
      client.release();
    }
  } catch (e) {
    console.error("ingest_batch", (e as Error).message);
    send(500, { ok: false, error: "error de base de datos" });
  }
}).listen(port, () => console.log(`ingest local en http://localhost:${port}`));

// Mapa del día: baja solo las regiones que han cambiado, las pinta, compone una imagen y la sube.
// Todo es de solo lectura sobre el servidor. La web la publica con retraso (ajuste `map_delay_days`).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { rgbPalette } from "./palette.ts";
import { encodePng } from "./png.ts";
import { REGION, renderRegion } from "./render.ts";

/** Lo mínimo que hace falta para leer archivos (lo cumplen los lectores del puente: local, SFTP y panel). */
export interface Reader {
  read(p: string): Promise<Buffer>;
  list(dir: string): Promise<{ name: string; size: number; mtimeMs: number }[]>;
}
type Log = (level: "info" | "warn" | "error", msg: string, extra?: unknown) => void;

export type Snapshot = {
  png: Buffer; width: number; height: number;
  /** Bloque del mundo que cae en la esquina superior izquierda, y bloques por píxel. */
  originX: number; originZ: number; scale: number;
  regions: number; updated: number;
};

const MAX_SIDE = 4096, MAX_AREA = 10_000_000;

/** Se quedan el núcleo explorado y los grupos cercanos; las regiones sueltas a kilómetros no agrandan el mapa. */
export function mainArea(coords: [number, number][]): [number, number][] {
  const left = new Set(coords.map(([x, z]) => `${x},${z}`));
  const groups: [number, number][][] = [];
  for (const start of coords) {
    if (!left.delete(`${start[0]},${start[1]}`)) continue;
    const group = [start];
    for (let i = 0; i < group.length; i++) {
      const [x, z] = group[i];
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
        if (left.delete(`${x + dx},${z + dz}`)) group.push([x + dx, z + dz]);
      }
    }
    groups.push(group);
  }
  groups.sort((a, b) => b.length - a.length);
  return groups.filter((g, i) => i === 0 || g.length >= 4).flat();
}

export function pickScale(wBlocks: number, hBlocks: number): number {
  for (const s of [1, 2, 3, 4, 6, 8, 12, 16]) {
    if (Math.max(wBlocks, hBlocks) / s <= MAX_SIDE && (wBlocks / s) * (hBlocks / s) <= MAX_AREA) return s;
  }
  return 32;
}

export async function regionDir(files: Reader, worldDir: string, dimension = "overworld"): Promise<string> {
  const modern = `${worldDir}/dimensions/minecraft/${dimension}/region`;
  if ((await files.list(modern)).length) return modern;
  return dimension === "overworld" ? `${worldDir}/region` : `${worldDir}/${dimension === "the_nether" ? "DIM-1" : "DIM1"}/region`;
}

export async function renderDaily(files: Reader, opts: { worldDir: string; stateDir: string; dimension?: string; log?: Log }): Promise<Snapshot | null> {
  const dimension = opts.dimension ?? "overworld";
  const log = opts.log ?? (() => {});
  const cache = path.join(opts.stateDir, "map", dimension);
  fs.mkdirSync(cache, { recursive: true });
  const indexFile = path.join(cache, "index.json");
  const index: Record<string, { mtimeMs: number; size: number; empty?: boolean }> =
    fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, "utf8")) : {};

  const dir = await regionDir(files, opts.worldDir, dimension);
  const listed = (await files.list(dir)).filter((f) => /^r\.-?\d+\.-?\d+\.mca$/.test(f.name) && f.size >= 8192);
  if (!listed.length) return null;
  const todo = listed.filter((f) => index[f.name]?.mtimeMs !== f.mtimeMs || index[f.name]?.size !== f.size);
  if (todo.length) log("info", `Mapa: ${todo.length} de ${listed.length} regiones han cambiado (${Math.round(todo.reduce((n, f) => n + f.size, 0) / 1e6)} MB a leer)`);

  let updated = 0, next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const f = todo[next++];
      try {
        const tile = renderRegion(await files.read(`${dir}/${f.name}`), dimension === "the_nether" ? { ceiling: 126 } : {});
        if (tile) fs.writeFileSync(path.join(cache, f.name + ".gz"), zlib.gzipSync(tile));
        index[f.name] = { mtimeMs: f.mtimeMs, size: f.size, ...(tile ? {} : { empty: true }) };
        updated++;
        if (updated % 10 === 0) {
          fs.writeFileSync(indexFile, JSON.stringify(index));
          log("info", `Mapa: ${updated}/${todo.length} regiones`);
        }
      } catch (e) {
        // Se queda la tesela de ayer y se reintenta mañana.
        log("warn", `Mapa: no he podido leer ${f.name}: ${e instanceof Error ? e.message : e}`);
      }
    }
  };
  await Promise.all([worker(), worker()]);
  fs.writeFileSync(indexFile, JSON.stringify(index));

  const have = Object.entries(index).filter(([n, v]) => !v.empty && fs.existsSync(path.join(cache, n + ".gz")))
    .map(([n]) => n.split(".").slice(1, 3).map(Number) as [number, number]);
  const area = mainArea(have);
  if (!area.length) return null;
  const minX = Math.min(...area.map((c) => c[0])), maxX = Math.max(...area.map((c) => c[0]));
  const minZ = Math.min(...area.map((c) => c[1])), maxZ = Math.max(...area.map((c) => c[1]));
  const scale = pickScale((maxX - minX + 1) * REGION, (maxZ - minZ + 1) * REGION);
  const tilePx = Math.ceil(REGION / scale);
  const width = (maxX - minX + 1) * tilePx, height = (maxZ - minZ + 1) * tilePx;
  const pixels = new Uint8Array(width * height);
  const half = scale >> 1;
  for (const [rx, rz] of area) {
    const tile = zlib.gunzipSync(fs.readFileSync(path.join(cache, `r.${rx}.${rz}.mca.gz`)));
    const ox = (rx - minX) * tilePx, oz = (rz - minZ) * tilePx;
    for (let z = 0; z < tilePx; z++) {
      const srcZ = Math.min(REGION - 1, z * scale + half) * REGION;
      const row = (oz + z) * width + ox;
      for (let x = 0; x < tilePx; x++) pixels[row + x] = tile[srcZ + Math.min(REGION - 1, x * scale + half)];
    }
  }
  return {
    png: encodePng(width, height, pixels, rgbPalette()), width, height,
    originX: minX * REGION, originZ: minZ * REGION, scale, regions: area.length, updated,
  };
}

/** Sube la imagen a la Edge Function `map`, firmada con el mismo secreto que `ingest`. */
export async function uploadSnapshot(url: string, secret: string, snap: Snapshot, day: string, dimension = "overworld"): Promise<void> {
  const meta = JSON.stringify({
    day, dimension, width: snap.width, height: snap.height,
    origin_x: snap.originX, origin_z: snap.originZ, blocks_per_px: snap.scale,
  });
  const ts = String(Date.now());
  const digest = crypto.createHash("sha256").update(snap.png).digest("hex");
  const signature = crypto.createHmac("sha256", secret).update(`${ts}.${digest}.${meta}`).digest("hex");
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "image/png", "x-senos-timestamp": ts, "x-senos-signature": signature, "x-senos-meta": meta },
    body: new Uint8Array(snap.png),
    signal: AbortSignal.timeout(120000),
  });
  if (!res.ok) throw new Error(`subida del mapa: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
}

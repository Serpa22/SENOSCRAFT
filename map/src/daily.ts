// Mapa del día: baja solo las regiones que han cambiado, las pinta, compone una imagen y la sube.
// Todo es de solo lectura sobre el servidor. La web la publica con retraso (ajuste `map_delay_days`).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { encodePng } from "./png.ts";
import { REGION, RENDER_VERSION, renderRegion } from "./render.ts";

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
  /** Teselas a tamaño real (un píxel por bloque) que han cambiado desde la última subida. */
  tiles: { rx: number; rz: number; hash: string; png: () => Buffer }[];
  /** Marca como subida una tesela, para no volver a enviarla si no cambia. */
  markUploaded: (rx: number, rz: number, hash: string) => void;
};

// La vista general es pequeña a propósito: el detalle lo dan las teselas.
const MAX_SIDE = 2048, MAX_AREA = 3_500_000;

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
  type Entry = { mtimeMs: number; size: number; empty?: boolean; hash?: string; uploaded?: string };
  let index: Record<string, Entry> = {};
  if (fs.existsSync(indexFile)) {
    const saved = JSON.parse(fs.readFileSync(indexFile, "utf8")) as { version?: number; regions?: Record<string, Entry> };
    // Si ha cambiado la forma de pintar, las teselas guardadas ya no valen: se rehacen todas.
    if (saved.version === RENDER_VERSION && saved.regions) index = saved.regions;
  }
  const saveIndex = () => fs.writeFileSync(indexFile, JSON.stringify({ version: RENDER_VERSION, regions: index }));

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
        if (tile) fs.writeFileSync(path.join(cache, f.name + ".gz"), zlib.gzipSync(tile, { level: 6 }));
        index[f.name] = {
          mtimeMs: f.mtimeMs, size: f.size, uploaded: index[f.name]?.uploaded,
          ...(tile ? { hash: crypto.createHash("sha256").update(tile).digest("hex").slice(0, 32) } : { empty: true }),
        };
        updated++;
        if (updated % 10 === 0) {
          saveIndex();
          log("info", `Mapa: ${updated}/${todo.length} regiones`);
        }
      } catch (e) {
        // Se queda la tesela de ayer y se reintenta mañana.
        log("warn", `Mapa: no he podido leer ${f.name}: ${e instanceof Error ? e.message : e}`);
      }
    }
  };
  await Promise.all([worker(), worker()]);
  saveIndex();

  const have = Object.entries(index).filter(([n, v]) => !v.empty && fs.existsSync(path.join(cache, n + ".gz")))
    .map(([n]) => n.split(".").slice(1, 3).map(Number) as [number, number]);
  const area = mainArea(have);
  if (!area.length) return null;
  const minX = Math.min(...area.map((c) => c[0])), maxX = Math.max(...area.map((c) => c[0]));
  const minZ = Math.min(...area.map((c) => c[1])), maxZ = Math.max(...area.map((c) => c[1]));
  const scale = pickScale((maxX - minX + 1) * REGION, (maxZ - minZ + 1) * REGION);
  const tilePx = Math.ceil(REGION / scale);
  const width = (maxX - minX + 1) * tilePx, height = (maxZ - minZ + 1) * tilePx;
  const pixels = new Uint8Array(width * height * 4);
  const load = (rx: number, rz: number) => zlib.gunzipSync(fs.readFileSync(path.join(cache, `r.${rx}.${rz}.mca.gz`)));
  for (const [rx, rz] of area) {
    const tile = load(rx, rz);
    const ox = (rx - minX) * tilePx, oz = (rz - minZ) * tilePx;
    // Cada píxel de la vista general es la media de los bloques que cubre
    for (let z = 0; z < tilePx; z++) {
      for (let x = 0; x < tilePx; x++) {
        let r = 0, g = 0, b = 0, n = 0;
        for (let dz = 0; dz < scale; dz++) {
          const sz = z * scale + dz;
          if (sz >= REGION) break;
          for (let dx = 0; dx < scale; dx++) {
            const sx = x * scale + dx;
            if (sx >= REGION) break;
            const k = (sz * REGION + sx) * 4;
            if (!tile[k + 3]) continue;
            r += tile[k]; g += tile[k + 1]; b += tile[k + 2]; n++;
          }
        }
        if (!n) continue;
        const o = ((oz + z) * width + ox + x) * 4;
        pixels[o] = r / n; pixels[o + 1] = g / n; pixels[o + 2] = b / n; pixels[o + 3] = 255;
      }
    }
  }
  const tiles = area
    .filter(([rx, rz]) => { const e = index[`r.${rx}.${rz}.mca`]; return e?.hash && e.hash !== e.uploaded; })
    .map(([rx, rz]) => ({ rx, rz, hash: index[`r.${rx}.${rz}.mca`].hash!, png: () => encodePng(REGION, REGION, load(rx, rz)) }));
  return {
    png: encodePng(width, height, pixels), width, height,
    originX: minX * REGION, originZ: minZ * REGION, scale, regions: area.length, updated, tiles,
    markUploaded: (rx, rz, hash) => { const e = index[`r.${rx}.${rz}.mca`]; if (e) { e.uploaded = hash; saveIndex(); } },
  };
}

async function send(url: string, secret: string, png: Buffer, meta: Record<string, unknown>): Promise<void> {
  const raw = JSON.stringify(meta);
  const ts = String(Date.now());
  const digest = crypto.createHash("sha256").update(png).digest("hex");
  const signature = crypto.createHmac("sha256", secret).update(`${ts}.${digest}.${raw}`).digest("hex");
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "image/png", "x-senos-timestamp": ts, "x-senos-signature": signature, "x-senos-meta": raw },
    body: new Uint8Array(png),
    signal: AbortSignal.timeout(120000),
  });
  if (!res.ok) throw new Error(`subida del mapa: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
}

/**
 * Sube a la Edge Function `map`, firmado con el mismo secreto que `ingest`: primero las teselas que han cambiado
 * y al final la vista general. Si se corta a medias, la próxima vez sigue por donde iba.
 */
export async function uploadSnapshot(url: string, secret: string, snap: Snapshot, day: string, dimension = "overworld", log: Log = () => {}): Promise<void> {
  let done = 0;
  for (const t of snap.tiles) {
    await send(url, secret, t.png(), { kind: "tile", day, dimension, rx: t.rx, rz: t.rz, width: REGION, height: REGION });
    snap.markUploaded(t.rx, t.rz, t.hash);
    if (++done % 20 === 0) log("info", `Mapa: ${done}/${snap.tiles.length} teselas subidas`);
  }
  await send(url, secret, snap.png, {
    kind: "overview", day, dimension, width: snap.width, height: snap.height,
    origin_x: snap.originX, origin_z: snap.originZ, blocks_per_px: snap.scale,
  });
}

// De una región (.mca) a una tesela de 512×512 píxeles (RGBA), un píxel por bloque, vista desde arriba.
import { LongArray, unpack, type Nbt } from "./nbt.ts";
import { colorOf, DEFAULT_TINT, KIND, tintOf, type BlockColor, type Tint } from "./palette.ts";
import { chunksOf } from "./region.ts";

export const REGION = 512;
/** Cambia cuando cambia la forma de pintar: obliga a rehacer las teselas guardadas. */
export const RENDER_VERSION = 2;

type Section = { colors: BlockColor[]; data: LongArray | null; bits: number; tints: Tint[]; biomeData: LongArray | null; biomeBits: number };

function sectionsOf(chunk: { [k: string]: Nbt }): Map<number, Section> {
  const out = new Map<number, Section>();
  for (const s of (chunk.sections as { [k: string]: Nbt }[] | undefined) ?? []) {
    const bs = s.block_states as { palette?: unknown[]; data?: LongArray } | undefined;
    if (!bs?.palette?.length) continue;
    const colors = bs.palette.map((p) => colorOf(blockName(p)));
    if (colors.every((c) => c.kind === KIND.skip)) continue; // sección vacía (aire)
    const bio = s.biomes as { palette?: unknown[]; data?: LongArray } | undefined;
    const tints = (bio?.palette ?? []).map((b) => tintOf(blockName(b)));
    out.set(s.Y as number, {
      colors, data: bs.data instanceof LongArray && bs.palette.length > 1 ? bs.data : null,
      bits: Math.max(4, Math.ceil(Math.log2(bs.palette.length))),
      tints: tints.length ? tints : [DEFAULT_TINT],
      biomeData: bio?.data instanceof LongArray && tints.length > 1 ? bio.data : null,
      biomeBits: Math.max(1, Math.ceil(Math.log2(Math.max(2, tints.length)))),
    });
  }
  return out;
}

/**
 * Nombre de un bloque de la paleta. Según la versión viene como texto, como {Name}, como {id} o, en listas
 * mezcladas (26.x), envuelto en un compuesto con la clave vacía: {"": "minecraft:stone"}.
 */
export function blockName(p: unknown): string {
  if (typeof p === "string") return p;
  if (!p || typeof p !== "object") return "";
  const o = p as Record<string, unknown>;
  const v = o[""] ?? o.id ?? o.Name;
  return typeof v === "string" ? v : v && typeof v === "object" ? blockName(v) : "";
}

const SKIP: BlockColor = { r: 0, g: 0, b: 0, kind: KIND.skip };
const at = (s: Section, x: number, y: number, z: number) =>
  s.data ? s.colors[unpack(s.data, s.bits, ((y & 15) << 8) | (z << 4) | x)] ?? SKIP : s.colors[0];
const tintAt = (s: Section, x: number, y: number, z: number) =>
  s.biomeData ? s.tints[unpack(s.biomeData, s.biomeBits, (((y & 15) >> 2) << 4) | ((z >> 2) << 2) | (x >> 2))] ?? s.tints[0] : s.tints[0];

const NO_H = -32768;

/**
 * Pinta una región. Devuelve 512×512×4 bytes (RGBA; alfa 0 = sin datos) o null si no hay ningún trozo generado.
 * `ceiling`: para dimensiones con techo (Nether) se empieza a mirar por debajo de esa altura y bajo el primer hueco.
 */
export function renderRegion(region: Buffer, opts: { ceiling?: number } = {}): Uint8Array | null {
  const N = REGION * REGION;
  const rgb = new Float32Array(N * 3);
  const height = new Int16Array(N).fill(NO_H); // altura del terreno (o del fondo, si hay agua)
  const water = new Uint8Array(N); // profundidad del agua, 0 = tierra
  const filled = new Uint8Array(N);
  const tinted = new Uint8Array(N); // 1 hierba, 2 hojas: su tono se suaviza entre biomas vecinos
  let any = false;

  for (const { cx, cz, chunk } of chunksOf(region)) {
    if (chunk.Status !== "minecraft:full") continue;
    const sections = sectionsOf(chunk);
    if (!sections.size) continue;
    any = true;
    const ys = [...sections.keys()];
    const top = Math.max(...ys) * 16 + 15, bottom = Math.min(...ys) * 16;
    const hm = (chunk.Heightmaps as { WORLD_SURFACE?: LongArray } | undefined)?.WORLD_SURFACE;
    const minY = ((chunk.yPos as number) ?? -4) * 16;
    const useHm = hm instanceof LongArray && hm.length >= 37;

    for (let z = 0; z < 16; z++) {
      for (let x = 0; x < 16; x++) {
        let y = top;
        if (opts.ceiling !== undefined) {
          y = Math.min(top, opts.ceiling);
          while (y >= bottom) {
            const s = sections.get(y >> 4);
            if (!s || at(s, x, y, z).kind === KIND.skip) break;
            y--;
          }
        } else if (useHm) {
          y = Math.min(top, unpack(hm!, 9, z * 16 + x) + minY - 1);
        }
        let c = SKIP, sec: Section | undefined;
        while (y >= bottom) {
          sec = sections.get(y >> 4);
          if (!sec) { y = (y >> 4) * 16 - 1; continue; }
          c = at(sec, x, y, z);
          if (c.kind !== KIND.skip) break;
          y--;
        }
        if (c.kind === KIND.skip || !sec) continue;
        const i = (cz * 16 + z) * REGION + cx * 16 + x;
        const tint = tintAt(sec, x, y, z);
        filled[i] = 1;
        let r = c.r, g = c.g, b = c.b;
        if (c.kind === KIND.grass) { r = tint.grass[0] * 0.82; g = tint.grass[1] * 0.82; b = tint.grass[2] * 0.82; tinted[i] = 1; }
        else if (c.kind === KIND.foliage) { r = tint.foliage[0] * 0.66; g = tint.foliage[1] * 0.66; b = tint.foliage[2] * 0.66; tinted[i] = 2; }
        else if (c.kind === KIND.water) {
          // Se baja hasta el fondo: el agua deja ver lo que hay debajo, cada vez menos según la profundidad.
          let d = 1, floor = SKIP, fy = y - 1;
          for (; fy >= bottom && d < 40; fy--, d++) {
            const s = sections.get(fy >> 4);
            if (!s) break;
            const f = at(s, x, fy, z);
            if (f.kind !== KIND.water && f.kind !== KIND.skip) { floor = f; break; }
            if (f.kind === KIND.skip) break;
          }
          const a = Math.min(0.94, 0.5 + d * 0.035), dark = Math.max(0.55, 1 - d * 0.018);
          const fr = floor.kind === KIND.skip ? 60 : floor.kind === KIND.grass ? tint.grass[0] * 0.8 : floor.r;
          const fg = floor.kind === KIND.skip ? 70 : floor.kind === KIND.grass ? tint.grass[1] * 0.8 : floor.g;
          const fb = floor.kind === KIND.skip ? 90 : floor.kind === KIND.grass ? tint.grass[2] * 0.8 : floor.b;
          r = (fr * (1 - a) + tint.water[0] * 0.82 * a) * dark;
          g = (fg * (1 - a) + tint.water[1] * 0.82 * a) * dark;
          b = (fb * (1 - a) + tint.water[2] * 0.82 * a) * dark;
          water[i] = Math.min(255, d);
          y = fy;
        }
        rgb[i * 3] = r; rgb[i * 3 + 1] = g; rgb[i * 3 + 2] = b;
        height[i] = y;
      }
    }
  }
  if (!any) return null;

  blendTints(rgb, tinted);

  // Relieve: cada bloque se aclara u oscurece según suba o baje respecto a sus vecinos del norte y del oeste,
  // más un toque de claridad con la altitud. En el agua el relieve del fondo apenas se nota.
  const out = new Uint8Array(N * 4);
  for (let z = 0; z < REGION; z++) {
    for (let x = 0; x < REGION; x++) {
      const i = z * REGION + x;
      if (!filled[i]) continue;
      const h = height[i];
      const hn = z > 0 && filled[i - REGION] ? height[i - REGION] : h;
      const hw = x > 0 && filled[i - 1] ? height[i - 1] : h;
      const hnw = z > 0 && x > 0 && filled[i - REGION - 1] ? height[i - REGION - 1] : h;
      let slope = (h - hn) + (h - hw) + (h - hnw) * 0.5;
      slope = Math.max(-5, Math.min(5, slope));
      const steps = Math.round(slope * 2) / 2; // tonos escalonados: la imagen comprime mucho mejor
      let f = 1 + steps * (water[i] ? 0.012 : 0.05);
      if (!water[i]) f *= 1 + Math.max(-0.08, Math.min(0.14, Math.round((h - 70) / 8) * 0.012));
      out[i * 4] = Math.max(0, Math.min(255, Math.round(rgb[i * 3] * f)));
      out[i * 4 + 1] = Math.max(0, Math.min(255, Math.round(rgb[i * 3 + 1] * f)));
      out[i * 4 + 2] = Math.max(0, Math.min(255, Math.round(rgb[i * 3 + 2] * f)));
      out[i * 4 + 3] = 255;
    }
  }
  return out;
}

/** Suaviza el tono de hierba y hojas en las fronteras entre biomas (media de los vecinos del mismo tipo, radio 4). */
function blendTints(rgb: Float32Array, tinted: Uint8Array) {
  const R = 4, N = REGION * REGION;
  const tmp = new Float32Array(N * 3);
  for (const horizontal of [true, false]) {
    const src = horizontal ? rgb : tmp, dst = horizontal ? tmp : rgb;
    const step = horizontal ? 1 : REGION;
    for (let z = 0; z < REGION; z++) {
      for (let x = 0; x < REGION; x++) {
        const i = z * REGION + x, k = tinted[i];
        if (!k) { if (horizontal) { tmp[i * 3] = rgb[i * 3]; tmp[i * 3 + 1] = rgb[i * 3 + 1]; tmp[i * 3 + 2] = rgb[i * 3 + 2]; } continue; }
        const pos = horizontal ? x : z;
        let r = 0, g = 0, b = 0, n = 0;
        for (let d = -R; d <= R; d++) {
          if (pos + d < 0 || pos + d >= REGION) continue;
          const j = i + d * step;
          if (tinted[j] !== k) continue;
          r += src[j * 3]; g += src[j * 3 + 1]; b += src[j * 3 + 2]; n++;
        }
        dst[i * 3] = r / n; dst[i * 3 + 1] = g / n; dst[i * 3 + 2] = b / n;
      }
    }
  }
}

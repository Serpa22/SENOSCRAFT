// De una región (.mca) a una tesela de 512×512: un índice de color por columna de bloques, vista desde arriba.
import { LongArray, unpack, type Nbt } from "./nbt.ts";
import { colorOf, finalIndex, WATER, waterIndex } from "./palette.ts";
import { chunksOf } from "./region.ts";

export const REGION = 512;

type Section = { colors: Uint8Array; data: LongArray | null; bits: number };

function sectionsOf(chunk: { [k: string]: Nbt }): Map<number, Section> {
  const out = new Map<number, Section>();
  for (const s of (chunk.sections as { [k: string]: Nbt }[] | undefined) ?? []) {
    const bs = s.block_states as { palette?: (string | { Name: string })[]; data?: LongArray } | undefined;
    if (!bs?.palette?.length) continue;
    const colors = Uint8Array.from(bs.palette, (p) => colorOf(typeof p === "string" ? p : p?.Name ?? ""));
    if (colors.every((c) => c === 0)) continue; // sección vacía (aire)
    const data = bs.data instanceof LongArray && bs.palette.length > 1 ? bs.data : null;
    out.set(s.Y as number, { colors, data, bits: Math.max(4, Math.ceil(Math.log2(bs.palette.length))) });
  }
  return out;
}

const at = (s: Section, x: number, y: number, z: number) =>
  s.data ? s.colors[unpack(s.data, s.bits, ((y & 15) << 8) | (z << 4) | x)] ?? 0 : s.colors[0];

/**
 * Pinta una región. Devuelve los índices de color finales (0 = sin datos) o null si no hay ningún trozo generado.
 * `ceiling`: para dimensiones con techo (Nether) se empieza a mirar por debajo de esa altura y bajo el primer hueco.
 */
export function renderRegion(region: Buffer, opts: { ceiling?: number } = {}): Uint8Array | null {
  const base = new Uint8Array(REGION * REGION);
  const height = new Int16Array(REGION * REGION);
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
    const hmBits = hm instanceof LongArray ? (hm.length >= 37 ? 9 : 0) : 0;

    for (let z = 0; z < 16; z++) {
      for (let x = 0; x < 16; x++) {
        let y = top;
        if (opts.ceiling !== undefined) {
          // Bajo el techo: se baja hasta el primer hueco y, desde ahí, hasta el primer bloque.
          y = Math.min(top, opts.ceiling);
          while (y >= bottom) {
            const s = sections.get(y >> 4);
            if (!s || at(s, x, y, z) === 0) break;
            y--;
          }
        } else if (hmBits) {
          y = Math.min(top, unpack(hm!, hmBits, z * 16 + x) + minY - 1);
        }
        let c = 0;
        while (y >= bottom) {
          const s = sections.get(y >> 4);
          if (!s) { y = (y >> 4) * 16 - 1; continue; }
          c = at(s, x, y, z);
          if (c) break;
          y--;
        }
        if (!c) continue;
        const i = (cz * 16 + z) * REGION + cx * 16 + x;
        if (c === WATER) {
          let d = 1;
          for (let yy = y - 1; yy >= bottom && d < 12; yy--, d++) {
            const s = sections.get(yy >> 4);
            if (!s || at(s, x, yy, z) !== WATER) break;
          }
          base[i] = waterIndex(d);
          height[i] = -32768; // el agua no da sombra
        } else {
          base[i] = c;
          height[i] = y;
        }
      }
    }
  }
  if (!any) return null;

  // Relieve: más claro si el terreno sube hacia el noroeste, más oscuro si baja.
  const out = new Uint8Array(REGION * REGION);
  for (let z = 0; z < REGION; z++) {
    for (let x = 0; x < REGION; x++) {
      const i = z * REGION + x;
      const b = base[i];
      if (!b) continue;
      let shade = 1;
      const h = height[i];
      if (h !== -32768) {
        const n = z > 0 && base[i - REGION] ? height[i - REGION] : h;
        const w = x > 0 && base[i - 1] ? height[i - 1] : h;
        const ref = n === -32768 ? (w === -32768 ? h : w) : w === -32768 ? n : Math.max(n, w);
        const mn = Math.min(n === -32768 ? h : n, w === -32768 ? h : w);
        shade = h > mn && h >= ref ? 2 : h < ref ? 0 : 1;
      }
      out[i] = finalIndex(b, shade);
    }
  }
  return out;
}

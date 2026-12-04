// Lector de archivos de región (.mca): 32×32 trozos comprimidos. Solo lectura.
import zlib from "node:zlib";
import { parseNbt, type Nbt } from "./nbt.ts";

export type Chunk = { [k: string]: Nbt };

/** Recorre los trozos legibles de una región. Los que estén a medio escribir se saltan sin romper nada. */
export function* chunksOf(region: Buffer): Generator<{ cx: number; cz: number; chunk: Chunk }> {
  if (region.length < 8192) return;
  for (let i = 0; i < 1024; i++) {
    const loc = region.readUInt32BE(i * 4);
    const offset = (loc >>> 8) * 4096, sectors = loc & 0xff;
    if (!offset || !sectors || offset + 5 > region.length) continue;
    const len = region.readUInt32BE(offset);
    const kind = region[offset + 4];
    if (len < 2 || offset + 4 + len > region.length) continue;
    const data = region.subarray(offset + 5, offset + 4 + len);
    try {
      const raw = kind === 2 ? zlib.inflateSync(data) : kind === 1 ? zlib.gunzipSync(data) : kind === 3 ? data : null;
      if (!raw) continue; // compresión no soportada (LZ4) o trozo guardado en archivo aparte
      yield { cx: i & 31, cz: i >> 5, chunk: parseNbt(raw) };
    } catch {
      // trozo corrupto o a medio escribir
    }
  }
}

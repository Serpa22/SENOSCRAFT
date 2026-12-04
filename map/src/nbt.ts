// Lector mínimo de NBT (formato de datos de Minecraft Java), solo lo que necesita el mapa.
// Los arrays de enteros largos se devuelven como Uint32Array con pares [alto, bajo] para no usar BigInt.

export type Nbt = number | string | Uint8Array | Int32Array | LongArray | Nbt[] | { [k: string]: Nbt };
export class LongArray {
  readonly words: Uint32Array; // [hi0, lo0, hi1, lo1, …]
  constructor(words: Uint32Array) {
    this.words = words;
  }
  get length() {
    return this.words.length >> 1;
  }
}

export function parseNbt(buf: Buffer): { [k: string]: Nbt } {
  let p = 0;
  const str = () => {
    const n = buf.readUInt16BE(p);
    p += 2;
    const s = buf.toString("utf8", p, p + n);
    p += n;
    return s;
  };
  const payload = (type: number): Nbt => {
    switch (type) {
      case 1: return buf.readInt8(p++);
      case 2: p += 2; return buf.readInt16BE(p - 2);
      case 3: p += 4; return buf.readInt32BE(p - 4);
      case 4: p += 8; return Number(buf.readBigInt64BE(p - 8));
      case 5: p += 4; return buf.readFloatBE(p - 4);
      case 6: p += 8; return buf.readDoubleBE(p - 8);
      case 7: {
        const n = buf.readInt32BE(p);
        p += 4 + n;
        return buf.subarray(p - n, p);
      }
      case 8: return str();
      case 9: {
        const t = buf[p++];
        const n = buf.readInt32BE(p);
        p += 4;
        const out: Nbt[] = new Array(Math.max(0, n));
        for (let i = 0; i < n; i++) out[i] = payload(t);
        return out;
      }
      case 10: {
        const o: { [k: string]: Nbt } = {};
        for (;;) {
          const t = buf[p++];
          if (t === 0) return o;
          const k = str();
          o[k] = payload(t);
        }
      }
      case 11: {
        const n = buf.readInt32BE(p);
        p += 4;
        const a = new Int32Array(n);
        for (let i = 0; i < n; i++, p += 4) a[i] = buf.readInt32BE(p);
        return a;
      }
      case 12: {
        const n = buf.readInt32BE(p);
        p += 4;
        const a = new Uint32Array(n * 2);
        for (let i = 0; i < n * 2; i++, p += 4) a[i] = buf.readUInt32BE(p);
        return new LongArray(a);
      }
      default: throw new Error(`NBT: etiqueta desconocida ${type}`);
    }
  };
  if (buf[p++] !== 10) throw new Error("NBT: la raíz no es un compuesto");
  str();
  return payload(10) as { [k: string]: Nbt };
}

/**
 * Lee el valor `index` de un array empaquetado de `bits` bits por valor (los valores no cruzan de un entero
 * largo al siguiente: formato de 1.16 en adelante).
 */
export function unpack(longs: LongArray, bits: number, index: number): number {
  const perLong = Math.floor(64 / bits);
  const li = Math.floor(index / perLong);
  const off = (index - li * perLong) * bits;
  const hi = longs.words[li * 2], lo = longs.words[li * 2 + 1];
  const mask = (1 << bits) - 1;
  if (off + bits <= 32) return (lo >>> off) & mask;
  if (off >= 32) return (hi >>> (off - 32)) & mask;
  return ((lo >>> off) | (hi << (32 - off))) & mask;
}

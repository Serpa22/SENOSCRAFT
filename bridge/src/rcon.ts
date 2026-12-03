// Cliente RCON mínimo (protocolo Source RCON que trae el servidor vanilla). Sin dependencias.
// RCON no va cifrado: úsalo solo con el puerto limitado a la IP del puente.

import net from "node:net";

const TYPE_AUTH = 3;
const TYPE_COMMAND = 2;

function packet(id: number, type: number, body: string): Buffer {
  const payload = Buffer.from(body, "utf8");
  const buf = Buffer.alloc(14 + payload.length);
  buf.writeInt32LE(10 + payload.length, 0);
  buf.writeInt32LE(id, 4);
  buf.writeInt32LE(type, 8);
  payload.copy(buf, 12);
  return buf; // los dos bytes nulos finales ya están a cero
}

export class Rcon {
  private socket: net.Socket | null = null;
  private buffer = Buffer.alloc(0);
  private nextId = 1;
  private pending = new Map<number, { resolve: (s: string) => void; reject: (e: Error) => void; timer: NodeJS.Timeout }>();
  private chain: Promise<unknown> = Promise.resolve();
  private readonly host: string;
  private readonly port: number;
  private readonly password: string;
  private readonly timeoutMs: number;

  constructor(host: string, port: number, password: string, timeoutMs = 5000) {
    this.host = host;
    this.port = port;
    this.password = password;
    this.timeoutMs = timeoutMs;
  }

  private async connect(): Promise<void> {
    if (this.socket) return;
    await new Promise<void>((resolve, reject) => {
      const s = net.createConnection({ host: this.host, port: this.port });
      const fail = (e: Error) => { s.destroy(); reject(e); };
      s.setTimeout(this.timeoutMs, () => fail(new Error("RCON: tiempo de conexión agotado")));
      s.once("error", fail);
      s.once("connect", () => {
        s.setTimeout(0);
        s.removeListener("error", fail);
        this.socket = s;
        s.on("data", (d) => this.onData(d));
        s.on("error", () => this.drop(new Error("RCON: error de conexión")));
        s.on("close", () => this.drop(new Error("RCON: conexión cerrada")));
        resolve();
      });
    });
    try {
      await this.send(TYPE_AUTH, this.password);
    } catch (e) {
      this.drop(e as Error);
      throw e;
    }
  }

  private drop(err: Error) {
    this.socket?.destroy();
    this.socket = null;
    this.buffer = Buffer.alloc(0);
    for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(err); }
    this.pending.clear();
  }

  private onData(chunk: Buffer) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    while (this.buffer.length >= 4) {
      const len = this.buffer.readInt32LE(0);
      if (this.buffer.length < 4 + len) return;
      const id = this.buffer.readInt32LE(4);
      const body = this.buffer.toString("utf8", 12, 4 + len - 2);
      this.buffer = this.buffer.subarray(4 + len);
      if (id === -1) {
        // Contraseña incorrecta
        this.drop(new Error("RCON: contraseña incorrecta"));
        return;
      }
      const p = this.pending.get(id);
      if (p) { clearTimeout(p.timer); this.pending.delete(id); p.resolve(body); }
    }
  }

  private send(type: number, body: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        this.drop(new Error("RCON: sin respuesta"));
        reject(new Error("RCON: sin respuesta"));
      }, this.timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.socket!.write(packet(id, type, body));
    });
  }

  /** Ejecuta un comando. Las llamadas se encolan: una cada vez. */
  command(cmd: string): Promise<string> {
    const run = async () => {
      await this.connect();
      return this.send(TYPE_COMMAND, cmd);
    };
    const p = this.chain.then(run, run);
    this.chain = p.catch(() => {});
    return p;
  }

  close() {
    this.drop(new Error("RCON: cerrado"));
  }
}

/** «There are 2 of a max of 15 players online: A, B» */
export function parseList(out: string): { online: number; max: number; names: string[] } | null {
  const m = /There are (\d+) of a max of (\d+) players online:\s*(.*)$/s.exec(out.trim());
  if (!m) return null;
  // Con equipos, cada nombre llega adornado: «[Miembro] Nick  🏅🏅». Nos quedamos con el nick.
  const names = m[3].split(",")
    .map((s) => /[A-Za-z0-9_]{1,16}/.exec(s.trim().replace(/^\[[^\]]*\]\s*/, ""))?.[0] ?? "")
    .filter(Boolean);
  return { online: Number(m[1]), max: Number(m[2]), names };
}

/** «Steve has the following entity data: "minecraft:the_nether"» → nether */
export function parseDimension(out: string): "overworld" | "nether" | "end" | null {
  const m = /"minecraft:(overworld|the_nether|the_end)"/.exec(out);
  if (!m) return null;
  return m[1] === "overworld" ? "overworld" : m[1] === "the_nether" ? "nether" : "end";
}

/** «… entity data: {pos: [I; 10, 64, -3], dimension: "minecraft:overworld"}» */
export function parseDeathLocation(out: string): { dimension: string; x: number; y: number; z: number } | null {
  const pos = /pos:\s*\[I;\s*(-?\d+),\s*(-?\d+),\s*(-?\d+)\]/.exec(out);
  const dim = parseDimension(out);
  if (!pos || !dim) return null;
  return { dimension: dim, x: Number(pos[1]), y: Number(pos[2]), z: Number(pos[3]) };
}

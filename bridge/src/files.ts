// Acceso a los archivos del servidor: local (puente en la misma máquina o pruebas) o SFTP.
// Solo lectura: el puente nunca escribe ni borra nada en el servidor.

import fs from "node:fs/promises";
import path from "node:path";

export type FileStat = { size: number; mtimeMs: number };

export interface FileAccess {
  stat(p: string): Promise<FileStat | null>;
  read(p: string): Promise<Buffer>;
  /** Lee desde un desplazamiento hasta el final (para seguir el log sin releerlo entero). */
  readFrom(p: string, offset: number): Promise<Buffer>;
  list(dir: string): Promise<{ name: string; size: number; mtimeMs: number }[]>;
  close(): Promise<void>;
}

export class LocalFiles implements FileAccess {
  private readonly root: string;
  constructor(root: string) {
    this.root = root;
  }
  private abs(p: string) {
    return path.join(this.root, p);
  }
  async stat(p: string) {
    try {
      const s = await fs.stat(this.abs(p));
      return { size: s.size, mtimeMs: s.mtimeMs };
    } catch {
      return null;
    }
  }
  read(p: string) {
    return fs.readFile(this.abs(p));
  }
  async readFrom(p: string, offset: number) {
    const fh = await fs.open(this.abs(p), "r");
    try {
      const { size } = await fh.stat();
      const len = Math.max(0, size - offset);
      const buf = Buffer.alloc(len);
      if (len > 0) await fh.read(buf, 0, len, offset);
      return buf;
    } finally {
      await fh.close();
    }
  }
  async list(dir: string) {
    try {
      const names = await fs.readdir(this.abs(dir));
      const out = [];
      for (const name of names) {
        const s = await fs.stat(path.join(this.abs(dir), name));
        if (s.isFile()) out.push({ name, size: s.size, mtimeMs: s.mtimeMs });
      }
      return out;
    } catch {
      return [];
    }
  }
  async close() {}
}

/** SFTP (el acceso habitual en paneles tipo Pterodactyl/Pelican). Reconecta solo si se cae. */
export class SftpFiles implements FileAccess {
  private client: any = null;
  private readonly opts: { host: string; port: number; username: string; password: string };
  private readonly root: string;

  constructor(opts: { host: string; port: number; username: string; password: string }, root = "/") {
    this.opts = opts;
    this.root = root;
  }
  private abs(p: string) {
    return path.posix.join(this.root, p);
  }
  private async conn() {
    if (this.client) return this.client;
    const { default: Client } = await import("ssh2-sftp-client");
    const c = new Client();
    await c.connect({ ...this.opts, readyTimeout: 15000, retries: 1 });
    c.on("error", () => { this.client = null; });
    c.on("end", () => { this.client = null; });
    c.on("close", () => { this.client = null; });
    this.client = c;
    return c;
  }
  private async run<T>(fn: (c: any) => Promise<T>): Promise<T> {
    try {
      return await fn(await this.conn());
    } catch (e) {
      // Un reintento con conexión nueva
      try { await this.client?.end(); } catch {}
      this.client = null;
      return fn(await this.conn());
    }
  }
  async stat(p: string) {
    try {
      const s = await this.run((c) => c.stat(this.abs(p)));
      return { size: s.size, mtimeMs: s.modifyTime };
    } catch {
      return null;
    }
  }
  read(p: string) {
    return this.run((c) => c.get(this.abs(p)) as Promise<Buffer>);
  }
  readFrom(p: string, offset: number) {
    return this.run((c) => c.get(this.abs(p), undefined, { readStreamOptions: { start: offset } }) as Promise<Buffer>);
  }
  async list(dir: string) {
    try {
      const items = await this.run((c) => c.list(this.abs(dir)));
      return items
        .filter((i: any) => i.type === "-")
        .map((i: any) => ({ name: i.name, size: i.size, mtimeMs: i.modifyTime }));
    } catch {
      return [];
    }
  }
  async close() {
    try { await this.client?.end(); } catch {}
    this.client = null;
  }
}

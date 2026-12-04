// Panel tipo Pterodactyl/Pelican (el de Vultam): consola en vivo por websocket y archivos por la API de cliente.
// Con esto no hace falta RCON ni SFTP, ni reiniciar el servidor. Solo se LEE; los únicos comandos que se
// escriben son consultas («list», «data get entity …») que no cambian nada del juego.

import type { FileAccess } from "./files.ts";
import { log } from "./util.ts";

export type PteroOpts = { url: string; server: string; key: string };

const ANSI = /\u001b\[[0-9;?]*[A-Za-z]|\u001b[=>]/g;

export class PteroApi {
  readonly base: string;
  private readonly opts: PteroOpts;

  constructor(opts: PteroOpts) {
    this.opts = { ...opts, url: opts.url.replace(/\/+$/, "") };
    this.base = `${this.opts.url}/api/client/servers/${opts.server}`;
  }
  get origin() {
    return this.opts.url;
  }

  async get<T = any>(path: string): Promise<T> {
    const res = await fetch(this.base + path, {
      headers: { authorization: `Bearer ${this.opts.key}`, accept: "application/json" },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`panel ${res.status} en ${path.split("?")[0]}`);
    return (await res.json()) as T;
  }

  async raw(path: string): Promise<Buffer> {
    const res = await fetch(this.base + path, {
      headers: { authorization: `Bearer ${this.opts.key}` },
      signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) throw new Error(`panel ${res.status} en ${path.split("?")[0]}`);
    return Buffer.from(await res.arrayBuffer());
  }
}

/** Archivos del servidor por la API del panel (solo lectura). */
export class PteroFiles implements FileAccess {
  private readonly api: PteroApi;
  private readonly root: string;

  constructor(api: PteroApi, root = "/") {
    this.api = api;
    this.root = root.replace(/\/+$/, "");
  }
  private abs(p: string) {
    return `${this.root}/${p}`.replace(/\/+/g, "/");
  }

  async list(dir: string) {
    try {
      const res = await this.api.get(`/files/list?directory=${encodeURIComponent(this.abs(dir))}`);
      return (res.data as any[])
        .filter((f) => f.attributes?.is_file)
        .map((f) => ({ name: String(f.attributes.name), size: Number(f.attributes.size), mtimeMs: Date.parse(f.attributes.modified_at) || 0 }));
    } catch {
      return [];
    }
  }
  async stat(p: string) {
    const i = p.lastIndexOf("/");
    const name = p.slice(i + 1);
    const hit = (await this.list(i < 0 ? "" : p.slice(0, i))).find((f) => f.name === name);
    return hit ? { size: hit.size, mtimeMs: hit.mtimeMs } : null;
  }
  /** Contenido tal cual, byte a byte (vale también para los .log.gz). */
  async read(p: string) {
    const q = `?file=${encodeURIComponent(this.abs(p))}`;
    try {
      return await this.api.raw(`/files/contents${q}`);
    } catch (e) {
      // Los archivos grandes (regiones del mundo) no salen por el editor del panel: se piden por descarga firmada.
      if (!/panel 400/.test(String(e))) throw e;
      const res = await this.api.get(`/files/download${q}`);
      const dl = await fetch(String(res.attributes.url), { signal: AbortSignal.timeout(300000) });
      if (!dl.ok) throw new Error(`descarga ${dl.status}`);
      return Buffer.from(await dl.arrayBuffer());
    }
  }
  /** La API no permite leer a trozos: se baja entero y se recorta. Por eso en este modo el log se repasa con calma. */
  async readFrom(p: string, offset: number) {
    return (await this.read(p)).subarray(offset);
  }
  async close() {}
}

type Waiter = { match: RegExp; resolve: (s: string) => void; reject: (e: Error) => void; timer: NodeJS.Timeout };

/** Consola en vivo. Reconecta sola y renueva su credencial temporal cuando el panel avisa. */
export class PteroConsole {
  private ws: WebSocket | null = null;
  private ready = false;
  private closed = false;
  private retry = 1000;
  private waiter: Waiter | null = null;
  private chain: Promise<unknown> = Promise.resolve();
  private readonly api: PteroApi;
  private readonly onLine: (line: string) => void;
  /** Estado que da el panel: running, offline, starting, stopping. */
  status = "";

  constructor(api: PteroApi, onLine: (line: string) => void) {
    this.api = api;
    this.onLine = onLine;
  }

  get connected() {
    return this.ready;
  }

  async connect(): Promise<void> {
    if (this.closed) return;
    try {
      const { data } = await this.api.get("/websocket");
      // El panel solo acepta conexiones cuyo origen sea él mismo.
      const ws = new (WebSocket as any)(data.socket, { headers: { Origin: this.api.origin } }) as WebSocket;
      this.ws = ws;
      ws.addEventListener("open", () => this.send("auth", data.token));
      ws.addEventListener("message", (ev) => this.handle(String(ev.data)));
      ws.addEventListener("close", () => this.reconnect());
      ws.addEventListener("error", () => { /* «close» llega después */ });
    } catch (e) {
      log("warn", `consola del panel: ${(e as Error).message}`);
      this.reconnect();
    }
  }

  private reconnect() {
    this.ready = false;
    this.ws = null;
    if (this.closed) return;
    setTimeout(() => void this.connect(), this.retry);
    this.retry = Math.min(this.retry * 2, 30000);
  }

  private send(event: string, arg?: string) {
    this.ws?.send(JSON.stringify({ event, args: arg === undefined ? [] : [arg] }));
  }

  private async handle(raw: string) {
    let msg: { event: string; args?: string[] };
    try { msg = JSON.parse(raw); } catch { return; }
    switch (msg.event) {
      case "auth success":
        if (!this.ready) log("info", "consola del panel conectada");
        this.ready = true;
        this.retry = 1000;
        break;
      case "token expiring":
      case "token expired":
        try { this.send("auth", (await this.api.get("/websocket")).data.token); } catch { this.ws?.close(); }
        break;
      case "status":
        this.status = msg.args?.[0] ?? "";
        break;
      case "console output":
        for (const part of (msg.args?.[0] ?? "").split("\n")) {
          const line = part.replace(ANSI, "").replace(/\r$/, "");
          if (!line) continue;
          const w = this.waiter;
          const body = line.slice(line.indexOf("]: ") + 3).replace(/^System chat: /, "");
          if (w && w.match.test(body)) {
            clearTimeout(w.timer);
            this.waiter = null;
            w.resolve(body);
          }
          this.onLine(line);
        }
        break;
    }
  }

  /**
   * Escribe una consulta en la consola y devuelve su respuesta (la primera línea que encaje).
   * Solo admite las consultas que usa el puente: así es imposible que mande otra cosa por error.
   */
  command(cmd: string): Promise<string> {
    const match = expectFor(cmd);
    if (!match) return Promise.reject(new Error(`comando no permitido: ${cmd.split(" ")[0]}`));
    const run = () => new Promise<string>((resolve, reject) => {
      if (!this.ready) return reject(new Error("consola del panel sin conexión"));
      const timer = setTimeout(() => { this.waiter = null; reject(new Error(`sin respuesta a «${cmd}»`)); }, 4000);
      this.waiter = { match, resolve, reject, timer };
      this.send("send command", cmd);
    });
    const next = this.chain.then(run, run);
    this.chain = next.catch(() => {});
    return next;
  }

  close() {
    this.closed = true;
    this.ws?.close();
  }
}

const NAME = "[A-Za-z0-9_]{1,16}";

/** Qué respuesta se espera de cada consulta permitida. */
export function expectFor(cmd: string): RegExp | null {
  if (cmd === "list") return /^There are \d+ of a max of \d+ players online/;
  const m = new RegExp(`^data get entity (${NAME}) (Dimension|LastDeathLocation)$`).exec(cmd);
  // El nombre puede venir adornado con su equipo: «[Miembro] Nick  🏅🏅     has the following…»
  if (m) return new RegExp(`^((?:\\[[^\\]]*\\] )?${m[1]}(?![A-Za-z0-9_]).*?has the following entity data: |No entity was found|Found no elements matching)`);
  return null;
}

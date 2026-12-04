import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/** Carga un .env sencillo (CLAVE=valor) sin dependencias. Las variables ya definidas mandan. */
export function loadEnv(file = ".env") {
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, "utf8").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 1) continue;
    const k = line.slice(0, i).trim();
    const v = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
    if (process.env[k] === undefined) process.env[k] = v;
  }
}

export type Config = ReturnType<typeof readConfig>;

export function readConfig() {
  const e = process.env;
  const req = (k: string) => {
    if (!e[k]) throw new Error(`Falta la variable ${k} (mira .env.example)`);
    return e[k]!;
  };
  return {
    ingestUrl: req("INGEST_URL"),
    ingestSecret: req("INGEST_SECRET"),
    // Mapa diario: se sube a la función `map`, hermana de `ingest`
    mapUrl: e.MAP_URL ?? req("INGEST_URL").replace(/\/ingest\/?$/, "/map"),
    mapEnabled: (e.MAP_ENABLED ?? "1") !== "0",
    mapHour: Number(e.MAP_HOUR ?? 5),
    stateDir: e.STATE_DIR ?? "./state",
    serverTz: e.SERVER_TZ ?? "Europe/Madrid",
    editionStart: e.EDITION_START ?? "2026-12-01T00:00:00+01:00",
    files: {
      mode: (e.FILES_MODE ?? "local") as "local" | "sftp" | "panel",
      root: e.FILES_ROOT ?? ".",
      sftpHost: e.SFTP_HOST ?? "",
      sftpPort: Number(e.SFTP_PORT ?? 2022),
      sftpUser: e.SFTP_USER ?? "",
      sftpPassword: e.SFTP_PASSWORD ?? "",
    },
    // Panel tipo Pterodactyl/Pelican: consola en vivo y archivos por su API
    panel: e.PANEL_URL
      ? { url: e.PANEL_URL, server: req("PANEL_SERVER_ID"), key: req("PANEL_API_KEY") }
      : null,
    dimensionPollMs: Number(e.DIMENSION_POLL_MS ?? 60000),
    worldDir: e.WORLD_DIR ?? "world",
    rcon: e.RCON_HOST
      ? { host: e.RCON_HOST, port: Number(e.RCON_PORT ?? 25575), password: req("RCON_PASSWORD") }
      : null,
    mcstatusAddress: e.MCSTATUS_ADDRESS ?? "",
    logPollMs: Number(e.LOG_POLL_MS ?? 2000),
    heartbeatMs: Number(e.HEARTBEAT_MS ?? 30000),
    statsPollMs: Number(e.STATS_POLL_MS ?? 60000),
  };
}

/** Convierte fecha y hora locales del servidor («2026-12-03», «21:04:11») a un instante UTC. */
export function localToUtc(date: string, time: string, tz: string): Date {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi, s] = time.split(":").map(Number);
  const wanted = Date.UTC(y, mo - 1, d, h, mi, s);
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  let guess = wanted;
  for (let i = 0; i < 3; i++) {
    const p = Object.fromEntries(fmt.formatToParts(new Date(guess)).map((x) => [x.type, x.value]));
    const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    if (shown === wanted) break;
    guess += wanted - shown;
  }
  return new Date(guess);
}

/** Fecha local del servidor (YYYY-MM-DD) para un instante. */
export function dateInTz(at: Date, tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function sha1(s: string): string {
  return crypto.createHash("sha1").update(s).digest("hex");
}

export function hmac(secret: string, timestamp: string, body: string): string {
  return crypto.createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

export function log(level: "info" | "warn" | "error", msg: string, extra?: unknown) {
  const line = `${new Date().toISOString()} [${level}] ${msg}${extra === undefined ? "" : " " + JSON.stringify(extra)}`;
  (level === "error" ? console.error : console.log)(line);
}

export type Item = Record<string, unknown> & { type: string; at?: string; key?: string };

/**
 * Cola persistente en disco: si la web o la red caen, no se pierde nada; al volver se reenvía todo en orden.
 */
export class Outbox {
  private items: Item[] = [];
  private readonly file: string;
  private readonly dead: string;
  private sending = false;
  private backoff = 1000;
  private timer: NodeJS.Timeout | null = null;
  private lags: number[] = [];
  private readonly url: string;
  private readonly secret: string;

  constructor(dir: string, url: string, secret: string) {
    fs.mkdirSync(dir, { recursive: true });
    this.file = path.join(dir, "outbox.jsonl");
    this.dead = path.join(dir, "rejected.jsonl");
    this.url = url;
    this.secret = secret;
    if (fs.existsSync(this.file)) {
      this.items = fs.readFileSync(this.file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
      if (this.items.length) log("info", `cola recuperada del disco: ${this.items.length} elementos pendientes`);
    }
  }

  get size() {
    return this.items.length;
  }
  get avgLagMs() {
    return this.lags.length ? Math.round(this.lags.reduce((a, b) => a + b, 0) / this.lags.length) : 0;
  }

  private persist() {
    const tmp = this.file + ".tmp";
    fs.writeFileSync(tmp, this.items.map((i) => JSON.stringify(i)).join("\n") + (this.items.length ? "\n" : ""));
    fs.renameSync(tmp, this.file);
  }

  push(...items: Item[]) {
    if (!items.length) return;
    // Los latidos antiguos no aportan nada: solo se guarda el último pendiente.
    if (items.some((i) => i.type === "heartbeat")) this.items = this.items.filter((i) => i.type !== "heartbeat");
    this.items.push(...items);
    this.persist();
    void this.flush();
  }

  async flush(): Promise<void> {
    if (this.sending || !this.items.length) return;
    this.sending = true;
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    try {
      while (this.items.length) {
        const batch = this.items.slice(0, 200);
        const body = JSON.stringify({ batch });
        const ts = String(Date.now());
        const res = await fetch(this.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-senos-timestamp": ts,
            "x-senos-signature": hmac(this.secret, ts, body),
          },
          body,
          signal: AbortSignal.timeout(15000),
        });
        if (res.status === 400 || res.status === 413) {
          // Datos mal formados: no tiene sentido reintentar. Se apartan para revisarlos.
          fs.appendFileSync(this.dead, batch.map((i) => JSON.stringify(i)).join("\n") + "\n");
          log("error", `lote rechazado (${res.status}): ${await res.text()}`);
        } else if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        } else {
          const now = Date.now();
          for (const i of batch) {
            if (i.at && !i.historical && ["join", "leave", "death", "advancement"].includes(i.type)) {
              this.lags.push(now - Date.parse(i.at));
              if (this.lags.length > 50) this.lags.shift();
            }
          }
        }
        this.items = this.items.slice(batch.length);
        this.persist();
        this.backoff = 1000;
      }
    } catch (e) {
      log("warn", `envío fallido, reintento en ${this.backoff} ms (${this.items.length} en cola): ${(e as Error).message}`);
      this.timer = setTimeout(() => void this.flush(), this.backoff);
      this.backoff = Math.min(this.backoff * 2, 60000);
    } finally {
      this.sending = false;
    }
  }
}

/** Pequeño almacén JSON para recordar por dónde iba el puente. */
export class State<T extends object> {
  data: T;
  private readonly file: string;
  constructor(dir: string, name: string, initial: T) {
    fs.mkdirSync(dir, { recursive: true });
    this.file = path.join(dir, name);
    this.data = fs.existsSync(this.file) ? { ...initial, ...JSON.parse(fs.readFileSync(this.file, "utf8")) } : initial;
  }
  save() {
    const tmp = this.file + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(this.data));
    fs.renameSync(tmp, this.file);
  }
}

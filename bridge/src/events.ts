// Convierte líneas del log en elementos para `ingest`. Lo comparten el puente en vivo y la importación histórica.
import { parseLine } from "./parser.ts";
import { addDays, localToUtc, sha1, type Item } from "./util.ts";

export class LogReader {
  /** nick → uuid (whitelist, usercache y líneas «UUID of player …») */
  readonly uuids = new Map<string, string>();
  readonly known = new Set<string>();
  private lastTime = "";
  private date: string;
  private tz: string;
  private readonly historical: boolean;

  constructor(tz: string, date: string, historical = false) {
    this.tz = tz;
    this.date = date;
    this.historical = historical;
  }

  private readonly rosterUuids = new Set<string>();

  addPlayer(name: string, uuid: string) {
    this.uuids.set(name, uuid.toLowerCase());
    this.known.add(name);
    this.rosterUuids.add(uuid.toLowerCase());
  }

  setTz(tz: string) {
    this.tz = tz;
  }
  get timeZone() {
    return this.tz;
  }

  setDate(date: string) {
    this.date = date;
    this.lastTime = "";
  }
  get currentDate() {
    return this.date;
  }

  /** Devuelve los elementos que genera la línea (normalmente 0 o 1). */
  feed(line: string): Item[] {
    const p = parseLine(line, this.known);
    if (!p) {
      // Aunque la línea no interese, su hora sirve para detectar el cambio de día.
      const t = /^\[(\d\d:\d\d:\d\d)\]/.exec(line)?.[1];
      if (t) this.tick(t);
      return [];
    }
    if (p.kind === "uuid") {
      // Solo se aprenden nicks cuyo UUID ya está en la whitelist (cubre cambios de nombre y mayúsculas).
      if (this.rosterUuids.has(p.uuid.toLowerCase())) this.addPlayer(p.name, p.uuid);
      return [];
    }
    this.tick(p.time);
    if (p.kind === "server") return [];

    const at = localToUtc(this.date, p.time, this.tz).toISOString();
    const uuid = this.uuids.get(p.name);
    if (!uuid) return [];
    const key = `log:${this.date}T${p.time}:${sha1(`${p.kind}|${line.slice(line.indexOf("]: ") + 3)}`).slice(0, 16)}`;
    const base = { at, key, uuid, name: p.name, ...(this.historical ? { historical: true } : {}) };

    switch (p.kind) {
      case "join":
      case "leave":
        return [{ type: p.kind, ...base }];
      case "advancement":
        return [{ type: "advancement", ...base, data: { kind: p.advKind, title: p.title } }];
      case "death":
        return [{
          type: "death", ...base, death_key: p.deathKey, killer: p.killer, weapon: p.weapon,
          message_en: p.messageEn, message_es: p.messageEs,
        }];
    }
  }

  /** Si la hora retrocede dentro del mismo archivo, ha pasado la medianoche. */
  private tick(time: string) {
    if (this.lastTime && time < this.lastTime && this.lastTime.slice(0, 2) === "23" && time.slice(0, 2) === "00") {
      this.date = addDays(this.date, 1);
    }
    this.lastTime = time;
  }
}

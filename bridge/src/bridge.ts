// SenosBridge · proceso principal. Solo OBSERVA el servidor (log, archivos, RCON de consulta) y avisa a la web.
// Nunca cambia nada del juego ni interfiere con la muerte permanente.

import { LogReader } from "./events.ts";
import { LocalFiles, SftpFiles, type FileAccess } from "./files.ts";
import { parseDeathLocation, parseDimension, parseList, Rcon } from "./rcon.ts";
import { advancementsItem, detectPlayerDirs, readRoster, statsItem } from "./server-data.ts";
import { dateInTz, loadEnv, log, Outbox, readConfig, State, type Item } from "./util.ts";

loadEnv();
const cfg = readConfig();

const files: FileAccess = cfg.files.mode === "sftp"
  ? new SftpFiles({ host: cfg.files.sftpHost, port: cfg.files.sftpPort, username: cfg.files.sftpUser, password: cfg.files.sftpPassword }, cfg.files.root)
  : new LocalFiles(cfg.files.root);
const rcon = cfg.rcon ? new Rcon(cfg.rcon.host, cfg.rcon.port, cfg.rcon.password) : null;
const outbox = new Outbox(cfg.stateDir, cfg.ingestUrl, cfg.ingestSecret);
const state = new State(cfg.stateDir, "state.json", {
  logOffset: -1,           // -1 = primera vez: empezar por el final del log (lo anterior lo trae `npm run import`)
  logDate: "",
  fileMtimes: {} as Record<string, number>,
});

const reader = new LogReader(cfg.serverTz, state.data.logDate || dateInTz(new Date(), cfg.serverTz));
let partial = "";
let lastError = "";

function reportError(where: string, e: unknown) {
  const message = `${where}: ${(e as Error).message ?? e}`;
  if (message !== lastError) {
    log("error", message);
    outbox.push({ type: "bridge_error", at: new Date().toISOString(), message });
    lastError = message;
  }
}

// ───────── Jugadores (whitelist + usercache) ─────────
async function syncRoster() {
  try {
    const roster = await readRoster(files);
    if (!roster.length) return;
    for (const r of roster) reader.addPlayer(r.name, r.uuid);
    outbox.push({ type: "roster", at: new Date().toISOString(), players: roster });
  } catch (e) {
    reportError("whitelist", e);
  }
}

// ───────── Registro del servidor ─────────
async function pollLog() {
  try {
    const st = await files.stat("logs/latest.log");
    if (!st) return;
    if (state.data.logOffset < 0) {
      state.data.logOffset = st.size;
      state.data.logDate = dateInTz(new Date(), cfg.serverTz);
      reader.setDate(state.data.logDate);
      state.save();
      return;
    }
    if (st.size < state.data.logOffset) {
      // El servidor ha rotado el log (reinicio o cambio de día): se empieza de cero.
      state.data.logOffset = 0;
      partial = "";
      reader.setDate(dateInTz(new Date(), cfg.serverTz));
    }
    if (st.size === state.data.logOffset) return;

    const chunk = await files.readFrom("logs/latest.log", state.data.logOffset);
    state.data.logOffset += chunk.length;
    const text = partial + chunk.toString("utf8");
    const lines = text.split("\n");
    partial = lines.pop() ?? "";

    const items: Item[] = [];
    for (const line of lines) {
      for (const it of reader.feed(line)) {
        items.push(it);
        if (it.type === "death") void fetchDeathLocation(String(it.name), String(it.uuid));
      }
    }
    outbox.push(...items);
    state.data.logDate = reader.currentDate;
    state.save();
  } catch (e) {
    reportError("log", e);
  }
}

// Coordenadas de la muerte: se guardan en una tabla privada (la web nunca las muestra exactas).
async function fetchDeathLocation(name: string, uuid: string) {
  if (!rcon) return;
  try {
    const loc = parseDeathLocation(await rcon.command(`data get entity ${name} LastDeathLocation`));
    if (loc) outbox.push({ type: "death_location", at: new Date().toISOString(), uuid, ...loc });
  } catch {
    // No es crítico: el jugador puede haberse desconectado ya.
  }
}

// ───────── Latido: conectados, dimensión y estado ─────────
async function heartbeat() {
  const at = new Date().toISOString();
  const beat: Item = {
    type: "heartbeat", at, queue_size: outbox.size, avg_lag_ms: outbox.avgLagMs,
    server_online: true, online_reliable: false, online: [],
  };
  if (rcon) {
    try {
      const list = parseList(await rcon.command("list"));
      if (list) {
        const online = [];
        for (const name of list.names) {
          const uuid = reader.uuids.get(name);
          if (!uuid) continue;
          let dimension: string | null = null;
          try {
            dimension = parseDimension(await rcon.command(`data get entity ${name} Dimension`));
          } catch {}
          online.push({ uuid, dimension });
        }
        beat.online = online;
        beat.online_reliable = true;
        beat.max_players = list.max;
        lastError = "";
      }
    } catch (e) {
      beat.server_online = false;
      reportError("rcon", e);
    }
  }
  outbox.push(beat);
}

// ───────── Respaldo: ping público ─────────
async function ping() {
  if (!cfg.mcstatusAddress) return;
  try {
    const res = await fetch(`https://api.mcstatus.io/v2/status/java/${cfg.mcstatusAddress}`, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return;
    const d = (await res.json()) as any;
    outbox.push({
      type: "ping", at: new Date().toISOString(), server_online: !!d.online,
      players_online: d.players?.online ?? 0, max_players: d.players?.max ?? null,
      version: d.version?.name_clean ?? null, motd: d.motd?.clean ?? null,
    });
  } catch {
    // El ping es solo un respaldo.
  }
}

// ───────── Estadísticas y logros ─────────
async function pollPlayerFiles() {
  try {
    const dirs = await detectPlayerDirs(files, cfg.worldDir);
    for (const [dir, kind] of [[dirs.stats, "stats"], [dirs.advancements, "advancements"]] as const) {
      for (const f of await files.list(dir)) {
        if (!f.name.endsWith(".json")) continue;
        const id = `${kind}/${f.name}`;
        if (state.data.fileMtimes[id] === f.mtimeMs) continue;
        const uuid = f.name.slice(0, -5).toLowerCase();
        const raw = (await files.read(`${dir}/${f.name}`)).toString("utf8");
        const at = new Date(f.mtimeMs || Date.now());
        const item = kind === "stats" ? statsItem(uuid, raw, at) : advancementsItem(uuid, raw, at);
        if (!item) continue;
        outbox.push(item);
        state.data.fileMtimes[id] = f.mtimeMs;
      }
    }
    state.save();
  } catch (e) {
    reportError("estadísticas", e);
  }
}

// ───────── Arranque ─────────
function every(ms: number, fn: () => Promise<void>) {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try { await fn(); } finally { running = false; }
  };
  void tick();
  return setInterval(tick, ms);
}

log("info", `SenosBridge arrancado · archivos: ${cfg.files.mode} · RCON: ${rcon ? "sí" : "no"} · zona horaria: ${cfg.serverTz}`);
await syncRoster();
const timers = [
  every(cfg.logPollMs, pollLog),
  every(cfg.heartbeatMs, heartbeat),
  every(cfg.statsPollMs, pollPlayerFiles),
  every(5 * 60000, syncRoster),
  every(60000, ping),
  every(5000, () => outbox.flush()),
];

async function shutdown() {
  log("info", "cerrando…");
  timers.forEach(clearInterval);
  state.save();
  rcon?.close();
  await files.close();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

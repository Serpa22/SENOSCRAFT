// SenosBridge · proceso principal. Solo OBSERVA el servidor (log, archivos, RCON de consulta) y avisa a la web.
// Nunca cambia nada del juego ni interfiere con la muerte permanente.

import { LogReader } from "./events.ts";
import { LocalFiles, SftpFiles, type FileAccess } from "./files.ts";
import { PteroApi, PteroConsole, PteroFiles } from "./ptero.ts";
import { parseDeathLocation, parseDimension, parseList, Rcon } from "./rcon.ts";
import { advancementsItem, detectPlayerDirs, deathLocationItem, gamemodeItem, playerDataDir, readRoster, statsItem } from "./server-data.ts";
import { dateInTz, loadEnv, log, Outbox, readConfig, State, type Item } from "./util.ts";

loadEnv();
const cfg = readConfig();

if (cfg.files.mode === "panel" && !cfg.panel) throw new Error("FILES_MODE=panel necesita PANEL_URL, PANEL_SERVER_ID y PANEL_API_KEY");
const panel = cfg.panel ? new PteroApi(cfg.panel) : null;
const files: FileAccess = cfg.files.mode === "panel"
  ? new PteroFiles(panel!, cfg.files.root)
  : cfg.files.mode === "sftp"
  ? new SftpFiles({ host: cfg.files.sftpHost, port: cfg.files.sftpPort, username: cfg.files.sftpUser, password: cfg.files.sftpPassword }, cfg.files.root)
  : new LocalFiles(cfg.files.root);
const rcon = cfg.rcon ? new Rcon(cfg.rcon.host, cfg.rcon.port, cfg.rcon.password) : null;
const outbox = new Outbox(cfg.stateDir, cfg.ingestUrl, cfg.ingestSecret);
const state = new State(cfg.stateDir, "state.json", {
  logOffset: -1,           // -1 = primera vez: empezar por el final del log (lo anterior lo trae `npm run import`)
  logDate: "",
  fileMtimes: {} as Record<string, number>,
});

// SERVER_TZ=auto: la zona se deduce de la primera línea que llegue en vivo (hasta entonces, UTC).
let tz = cfg.serverTz === "auto" ? "UTC" : cfg.serverTz;
let tzKnown = cfg.serverTz !== "auto";
const reader = new LogReader(tz, state.data.logDate || dateInTz(new Date(), tz));

/** Compara la hora que escribe el servidor con la real y se queda con el desfase (en cuartos de hora). */
function detectTz(line: string) {
  const m = /^\[(\d\d):(\d\d):(\d\d)\]/.exec(line);
  if (!m) return;
  const now = new Date();
  let diff = (Number(m[1]) * 60 + Number(m[2])) - (now.getUTCHours() * 60 + now.getUTCMinutes());
  if (diff > 14 * 60) diff -= 1440;
  if (diff < -12 * 60) diff += 1440;
  const q = Math.round(diff / 15) * 15;
  const abs = Math.abs(q);
  tz = `${q < 0 ? "-" : "+"}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
  tzKnown = true;
  reader.setTz(tz);
  reader.setDate(dateInTz(now, tz));
  log("info", `zona horaria del servidor detectada: UTC${tz} (ponla en SERVER_TZ para la importación histórica)`);
}

// Las líneas pueden llegar dos veces (consola en vivo y repaso del archivo): cada evento se encola una sola vez.
const seen = new Set<string>();
const online = new Set<string>();
function handleLines(lines: string[]) {
  const items: Item[] = [];
  for (const line of lines) {
    for (const it of reader.feed(line)) {
      const key = String(it.key);
      if (seen.has(key)) continue;
      seen.add(key);
      if (seen.size > 5000) seen.delete(seen.values().next().value!);
      items.push(it);
      if (it.type === "join") online.add(String(it.name));
      if (it.type === "leave" || it.type === "death") { online.delete(String(it.name)); dimensions.delete(String(it.name)); }
      if (it.type === "death") void fetchDeathLocation(String(it.name), String(it.uuid));
    }
  }
  if (items.length) outbox.push(...items);
  state.data.logDate = reader.currentDate;
}

const dimensions = new Map<string, string | null>();
const live = panel ? new PteroConsole(panel, (line) => {
  if (!tzKnown) detectTz(line);
  handleLines([line]);
}) : null;
/** Quién responde a las consultas: RCON si está configurado; si no, la consola del panel. */
const commander: { command(cmd: string): Promise<string> } | null = rcon ?? live;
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
    if (!tzKnown) return; // sin zona horaria no se puede fechar nada: se espera a la primera línea en vivo
    const st = await files.stat("logs/latest.log");
    if (!st) return;
    if (state.data.logOffset < 0) {
      state.data.logOffset = st.size;
      state.data.logDate = dateInTz(new Date(), tz);
      reader.setDate(state.data.logDate);
      state.save();
      return;
    }
    if (st.size < state.data.logOffset) {
      // El servidor ha rotado el log (reinicio o cambio de día): se empieza de cero.
      state.data.logOffset = 0;
      partial = "";
      reader.setDate(dateInTz(new Date(), tz));
    }
    if (st.size === state.data.logOffset) return;

    const chunk = await files.readFrom("logs/latest.log", state.data.logOffset);
    state.data.logOffset += chunk.length;
    const text = partial + chunk.toString("utf8");
    const lines = text.split("\n");
    partial = lines.pop() ?? "";

    handleLines(lines);
    state.save();
  } catch (e) {
    reportError("log", e);
  }
}

// Coordenadas de la muerte: se guardan en una tabla privada (la web nunca las muestra exactas).
async function fetchDeathLocation(name: string, uuid: string) {
  if (!commander) return;
  try {
    const loc = parseDeathLocation(await commander.command(`data get entity ${name} LastDeathLocation`));
    if (loc) outbox.push({ type: "death_location", at: new Date().toISOString(), uuid, ...loc });
  } catch {
    // No es crítico: el jugador puede haberse desconectado ya.
  }
}

// ───────── Latido: conectados, dimensión y estado ─────────
let beats = 0;
let lastDimensionAt = 0;
async function heartbeat() {
  const at = new Date().toISOString();
  const beat: Item = {
    type: "heartbeat", at, queue_size: outbox.size, avg_lag_ms: outbox.avgLagMs,
    server_online: true, online_reliable: false, online: [],
  };
  if (commander && (!live || live.connected)) {
    try {
      beats += 1;
      // Por RCON se pregunta siempre. Por la consola del panel cada consulta queda escrita en el registro,
      // así que la lista se lleva al día con las entradas y salidas y solo se repasa cada 10 latidos.
      if (rcon || beats % 10 === 1) {
        const list = parseList(await commander.command("list"));
        if (list) {
          online.clear();
          list.names.forEach((n) => online.add(n));
          beat.max_players = list.max;
        }
      }
      const askDimension = !!rcon || Date.now() - lastDimensionAt >= cfg.dimensionPollMs;
      if (askDimension) lastDimensionAt = Date.now();
      const now = [];
      for (const name of online) {
        const uuid = reader.uuids.get(name);
        if (!uuid) continue;
        if (askDimension) {
          try { dimensions.set(name, parseDimension(await commander.command(`data get entity ${name} Dimension`))); } catch {}
        }
        now.push({ uuid, dimension: dimensions.get(name) ?? null });
      }
      beat.online = now;
      beat.online_reliable = true;
      lastError = "";
    } catch (e) {
      beat.server_online = false;
      reportError(rcon ? "rcon" : "consola", e);
    }
  } else if (live) {
    beat.server_online = live.status !== "offline";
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
    // Modo de juego guardado: detecta resurrecciones (ritual o admin) sin preguntar nada por consola.
    const dataDir = playerDataDir(dirs.stats, cfg.worldDir);
    for (const f of await files.list(dataDir)) {
      if (!f.name.endsWith(".dat")) continue;
      const id = `data2/${f.name}`; // «data2»: obliga a releer una vez los archivos que ya vio una versión anterior (lugar de la muerte)
      if (state.data.fileMtimes[id] === f.mtimeMs) continue;
      const buf = await files.read(`${dataDir}/${f.name}`);
      const item = gamemodeItem(f.name.slice(0, -4).toLowerCase(), buf, new Date(f.mtimeMs || Date.now()));
      if (!item) continue;
      outbox.push(item);
      const where = deathLocationItem(f.name.slice(0, -4).toLowerCase(), buf, new Date(f.mtimeMs || Date.now()));
      if (where) outbox.push(where);
      state.data.fileMtimes[id] = f.mtimeMs;
    }
    state.save();
  } catch (e) {
    reportError("estadísticas", e);
  }
}

// ───────── Arranque ─────────
// ───────── Mapa diario ─────────
// Una vez al día (a partir de MAP_HOUR, hora de este ordenador) baja las regiones que han cambiado, pinta la
// imagen cenital y la sube. La web la publica con retraso. Si el ordenador estaba apagado, lo hace al arrancar.
let mapOff = !cfg.mapEnabled;
async function dailyMap() {
  if (mapOff || new Date().getHours() < cfg.mapHour) return;
  const today = dateInTz(new Date(), tz);
  // La marca lleva la versión del pintado: tras una actualización que lo mejora, se rehace sin esperar a mañana.
  const mark = async () => `${today}:v${(await import("../../map/src/render.ts").catch(() => ({ RENDER_VERSION: 0 }))).RENDER_VERSION}`;
  if ((state.data as { mapDay?: string }).mapDay === await mark()) return;
  let mod: typeof import("../../map/src/daily.ts");
  try {
    mod = await import("../../map/src/daily.ts");
  } catch {
    mapOff = true;
    log("warn", "Mapa diario desactivado: no encuentro la carpeta `map` junto a `bridge`.");
    return;
  }
  try {
    const snap = await mod.renderDaily(files, { worldDir: cfg.worldDir, stateDir: cfg.stateDir, log });
    if (!snap) return;
    await mod.uploadSnapshot(cfg.mapUrl, cfg.ingestSecret, snap, today, "overworld", log);
    (state.data as { mapDay?: string }).mapDay = await mark();
    state.save();
    log("info", `Mapa del ${today} subido (${snap.width}×${snap.height} px, ${snap.regions} regiones, ${snap.updated} actualizadas)`);
  } catch (e) {
    log("warn", `Mapa: ${e instanceof Error ? e.message : e}. Lo reintento en un rato.`);
  }
}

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

log("info", `SenosBridge arrancado · archivos: ${cfg.files.mode} · consola en vivo: ${live ? "sí" : "no"} · RCON: ${rcon ? "sí" : "no"} · zona horaria: ${cfg.serverTz}`);
if (live) await live.connect();
await syncRoster();
const timers = [
  // Con consola en vivo el archivo solo se repasa de vez en cuando, por si se escapó algo en un corte.
  every(live ? Math.max(cfg.logPollMs, 120000) : cfg.logPollMs, pollLog),
  every(cfg.heartbeatMs, heartbeat),
  every(cfg.statsPollMs, pollPlayerFiles),
  every(5 * 60000, syncRoster),
  every(60000, ping),
  every(20 * 60000, dailyMap),
  every(5000, () => outbox.flush()),
];

async function shutdown() {
  log("info", "cerrando…");
  timers.forEach(clearInterval);
  state.save();
  rcon?.close();
  live?.close();
  await files.close();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

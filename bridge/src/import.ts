// Importación histórica: reconstruye la edición a partir de los logs antiguos (logs/*.log.gz + latest.log)
// y de las estadísticas actuales. Solo lectura. Se puede repetir sin duplicar nada.
//   npm run import            → envía a `ingest`
//   npm run import -- --dry   → solo muestra lo que enviaría

import zlib from "node:zlib";
import { LogReader } from "./events.ts";
import { LocalFiles, SftpFiles, type FileAccess } from "./files.ts";
import { PteroApi, PteroFiles } from "./ptero.ts";
import { advancementsItem, detectPlayerDirs, deathLocationItem, gamemodeItem, playerDataDir, readRoster, readServerProperty, statsItem } from "./server-data.ts";
import { dateInTz, loadEnv, log, Outbox, readConfig, State, type Item } from "./util.ts";

loadEnv();
const cfg = readConfig();
const dry = process.argv.includes("--dry");
if (cfg.serverTz === "auto") {
  log("error", "La importación necesita la zona horaria real en SERVER_TZ (p. ej. UTC o Europe/Madrid). Arranca antes el puente con `npm start`: la detecta y la escribe en pantalla.");
  process.exit(1);
}
const files: FileAccess = cfg.files.mode === "panel" && cfg.panel
  ? new PteroFiles(new PteroApi(cfg.panel), cfg.files.root)
  : cfg.files.mode === "sftp"
  ? new SftpFiles({ host: cfg.files.sftpHost, port: cfg.files.sftpPort, username: cfg.files.sftpUser, password: cfg.files.sftpPassword }, cfg.files.root)
  : new LocalFiles(cfg.files.root);

const hardcore = await readServerProperty(files, "hardcore");
log("info", `server.properties → hardcore=${hardcore ?? "?"} (el puente no cambia nada: solo lo comprueba)`);

const roster = await readRoster(files);
if (!roster.length) {
  log("error", "No he podido leer whitelist.json: sin jugadores no se puede importar.");
  process.exit(1);
}
const items: Item[] = [{ type: "roster", at: new Date().toISOString(), players: roster }];

// Logs en orden cronológico: 2026-12-01-1.log.gz, 2026-12-01-2.log.gz, …, latest.log
const startDate = dateInTz(new Date(cfg.editionStart), cfg.serverTz);
const logs = (await files.list("logs"))
  .map((f) => ({ ...f, m: /^(\d{4}-\d{2}-\d{2})-(\d+)\.log\.gz$/.exec(f.name) }))
  .filter((f) => f.m && f.m[1] >= startDate)
  .sort((a, b) => (a.m![1] === b.m![1] ? Number(a.m![2]) - Number(b.m![2]) : a.m![1] < b.m![1] ? -1 : 1));

const reader = new LogReader(cfg.serverTz, startDate, true);
for (const r of roster) reader.addPlayer(r.name, r.uuid);

const counts: Record<string, number> = {};
const feedAll = (text: string) => {
  for (const line of text.split("\n")) {
    for (const it of reader.feed(line)) {
      if (it.at! < new Date(cfg.editionStart).toISOString()) continue;
      items.push(it);
      counts[it.type] = (counts[it.type] ?? 0) + 1;
    }
  }
};

for (const f of logs) {
  reader.setDate(f.m![1]);
  feedAll(zlib.gunzipSync(await files.read(`logs/${f.name}`)).toString("utf8"));
}
const latest = await files.stat("logs/latest.log");
if (latest) {
  // latest.log empieza el día en que se creó; si cruza la medianoche, el lector avanza la fecha solo.
  const text = (await files.read("logs/latest.log")).toString("utf8");
  const midnights = (() => {
    let n = 0, prev = "";
    for (const m of text.matchAll(/^\[(\d\d):\d\d:\d\d\]/gm)) {
      if (prev === "23" && m[1] === "00") n++;
      prev = m[1];
    }
    return n;
  })();
  const end = new Date(latest.mtimeMs - midnights * 86400000);
  reader.setDate(dateInTz(end, cfg.serverTz));
  feedAll(text);
}

// Estadísticas y logros actuales (confirman las muertes y dan las horas jugadas)
const dirs = await detectPlayerDirs(files, cfg.worldDir);
for (const [dir, kind] of [[dirs.stats, "stats"], [dirs.advancements, "advancements"]] as const) {
  for (const f of await files.list(dir)) {
    if (!f.name.endsWith(".json")) continue;
    const raw = (await files.read(`${dir}/${f.name}`)).toString("utf8");
    const uuid = f.name.slice(0, -5).toLowerCase();
    const it = kind === "stats" ? statsItem(uuid, raw, new Date(f.mtimeMs)) : advancementsItem(uuid, raw, new Date(f.mtimeMs));
    if (it) { items.push(it); counts[kind] = (counts[kind] ?? 0) + 1; }
  }
}

// Estado real de cada jugador (espectador = caído; supervivencia = sigue o ha sido revivido)
const dataDir = playerDataDir(dirs.stats, cfg.worldDir);
for (const f of await files.list(dataDir)) {
  if (!f.name.endsWith(".dat")) continue;
  const buf = await files.read(`${dataDir}/${f.name}`);
  const it = gamemodeItem(f.name.slice(0, -4).toLowerCase(), buf, new Date(f.mtimeMs));
  // El lugar de la muerte va antes que el modo de juego: así queda unido a la muerte aunque luego lo revivieran.
  const where = deathLocationItem(f.name.slice(0, -4).toLowerCase(), buf, new Date(f.mtimeMs));
  if (where) { items.push(where); counts.death_location = (counts.death_location ?? 0) + 1; }
  if (it) { items.push(it); counts.gamemode = (counts.gamemode ?? 0) + 1; }
}

log("info", `Importación: ${roster.length} jugadores, ${logs.length + (latest ? 1 : 0)} logs`, counts);
if (dry) {
  for (const it of items.filter((i) => i.type === "death")) console.log(`  ${it.at}  ${it.message_es}`);
  const names = new Map(roster.map((r) => [r.uuid.toLowerCase(), r.name]));
  const MODES = ["supervivencia", "creativo", "aventura", "espectador"];
  for (const it of items.filter((i) => i.type === "gamemode")) console.log(`  ${names.get(String(it.uuid)) ?? it.uuid}: ${MODES[Number(it.mode)]}${it.alive === false ? " · sin vida" : it.alive === null ? " · vida ?" : ""} (guardado ${it.at})`);
  process.exit(0);
}

const outbox = new Outbox(cfg.stateDir, cfg.ingestUrl, cfg.ingestSecret);
outbox.push(...items);
while (outbox.size) {
  await new Promise((r) => setTimeout(r, 500));
  await outbox.flush();
}
// El puente en vivo continuará desde el final del log actual.
if (latest) {
  const state = new State(cfg.stateDir, "state.json", { logOffset: -1, logDate: "", fileMtimes: {} as Record<string, number> });
  state.data.logOffset = latest.size;
  state.data.logDate = reader.currentDate;
  state.save();
}
log("info", "Importación enviada.");
await files.close();

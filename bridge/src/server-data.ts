// Lectura de whitelist, usercache, estadísticas y logros del servidor.
import zlib from "node:zlib";
import type { FileAccess } from "./files.ts";
import type { Item } from "./util.ts";

export type RosterEntry = { uuid: string; name: string };

async function readJson<T>(files: FileAccess, p: string): Promise<T | null> {
  try {
    return JSON.parse((await files.read(p)).toString("utf8")) as T;
  } catch {
    return null;
  }
}

/** Los jugadores de la edición son los de la whitelist; usercache aporta el nombre más reciente. */
export async function readRoster(files: FileAccess): Promise<RosterEntry[]> {
  const wl = (await readJson<{ uuid: string; name: string }[]>(files, "whitelist.json")) ?? [];
  const cache = (await readJson<{ uuid: string; name: string }[]>(files, "usercache.json")) ?? [];
  const latest = new Map(cache.map((c) => [c.uuid.toLowerCase(), c.name]));
  return wl.map((w) => ({ uuid: w.uuid.toLowerCase(), name: latest.get(w.uuid.toLowerCase()) ?? w.name }));
}

/** Lee una clave de server.properties (solo lectura). */
export async function readServerProperty(files: FileAccess, key: string): Promise<string | null> {
  try {
    const txt = (await files.read("server.properties")).toString("utf8");
    const m = new RegExp(`^${key.replace(/[.-]/g, "\\$&")}=(.*)$`, "m").exec(txt);
    return m ? m[1].trim() : null;
  } catch {
    return null;
  }
}

/**
 * Carpeta de estadísticas y logros. Desde 26.x están en world/players/{stats,advancements};
 * en versiones anteriores, en world/{stats,advancements}. Se detecta sola.
 */
export async function detectPlayerDirs(files: FileAccess, world: string): Promise<{ stats: string; advancements: string }> {
  for (const base of [`${world}/players`, world]) {
    if ((await files.list(`${base}/stats`)).length) return { stats: `${base}/stats`, advancements: `${base}/advancements` };
  }
  return { stats: `${world}/players/stats`, advancements: `${world}/players/advancements` };
}

const DISTANCE_KEYS = [
  "walk_one_cm", "sprint_one_cm", "crouch_one_cm", "swim_one_cm", "walk_on_water_one_cm", "walk_under_water_one_cm",
  "fall_one_cm", "climb_one_cm", "fly_one_cm", "aviate_one_cm", "boat_one_cm", "minecart_one_cm", "horse_one_cm",
  "pig_one_cm", "strider_one_cm", "happy_ghast_one_cm", "nautilus_one_cm",
];

export function statsItem(uuid: string, raw: string, at: Date): Item | null {
  let json: { stats?: Record<string, Record<string, number>> };
  try {
    json = JSON.parse(raw);
  } catch {
    return null; // el servidor lo estaba escribiendo: se leerá en la siguiente vuelta
  }
  const stats = json.stats ?? {};
  const custom = stats["minecraft:custom"] ?? {};
  const c = (k: string) => custom[`minecraft:${k}`] ?? 0;
  return {
    type: "stats",
    uuid,
    at: at.toISOString(),
    play_time_ticks: c("play_time"),
    deaths: c("deaths"),
    mob_kills: c("mob_kills"),
    player_kills: c("player_kills"),
    distance_cm: DISTANCE_KEYS.reduce((sum, k) => sum + c(k), 0),
    stats,
  };
}

export function advancementsItem(uuid: string, raw: string, at: Date): Item | null {
  let json: Record<string, { done?: boolean; criteria?: Record<string, string> }>;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const done: Record<string, string> = {};
  for (const [id, v] of Object.entries(json)) {
    // Las recetas desbloqueadas no son logros
    if (id.includes(":recipes/") || typeof v !== "object" || !v?.done) continue;
    const dates = Object.values(v.criteria ?? {}).map((d) => Date.parse(d.replace(" ", "T").replace(/ ([+-]\d\d)(\d\d)$/, "$1:$2"))).filter(Number.isFinite);
    done[id] = new Date(dates.length ? Math.max(...dates) : at.getTime()).toISOString();
  }
  return { type: "advancements", uuid, at: at.toISOString(), done };
}

/** Carpeta con los datos de cada jugador (26.3: world/players/data; antes: world/playerdata). */
export function playerDataDir(statsDir: string, world: string): string {
  return statsDir.endsWith("/players/stats") ? statsDir.replace(/stats$/, "data") : `${world}/playerdata`;
}

const GAMEMODE_TAG = Buffer.concat([Buffer.from([0x03, 0x00, 0x0e]), Buffer.from("playerGameType")]);
const HEALTH_TAG = Buffer.concat([Buffer.from([0x05, 0x00, 0x06]), Buffer.from("Health")]);

const LASTDEATH_TAG = Buffer.concat([Buffer.from([0x0a, 0x00, 0x11]), Buffer.from("LastDeathLocation")]);
const POS_TAG = Buffer.concat([Buffer.from([0x0b, 0x00, 0x03]), Buffer.from("pos"), Buffer.from([0, 0, 0, 3])]);
const DIM_TAG = Buffer.concat([Buffer.from([0x08, 0x00, 0x09]), Buffer.from("dimension")]);

/**
 * Lugar de la última muerte, tal como lo guarda el juego en el archivo del jugador. Así no hace falta preguntar
 * nada por consola. Solo lo ven los admins; la web pública enseña una zona aproximada y con retraso.
 * (La posición actual del jugador también está en ese archivo: no se lee nunca.)
 */
export function deathLocationItem(uuid: string, gz: Buffer, at: Date): Item | null {
  let nbt: Buffer;
  try {
    nbt = zlib.gunzipSync(gz);
  } catch {
    return null;
  }
  const i = nbt.indexOf(LASTDEATH_TAG);
  if (i < 0) return null;
  const scope = nbt.subarray(i, i + 200);
  const p = scope.indexOf(POS_TAG), d = scope.indexOf(DIM_TAG);
  if (p < 0 || d < 0 || p + POS_TAG.length + 12 > scope.length) return null;
  const len = scope.readUInt16BE(d + DIM_TAG.length);
  const dimension = scope.toString("utf8", d + DIM_TAG.length + 2, d + DIM_TAG.length + 2 + len).replace(/^minecraft:/, "");
  if (!/^[a-z0-9_:./-]{1,64}$/.test(dimension)) return null;
  const o = p + POS_TAG.length;
  return { type: "death_location", uuid, at: at.toISOString(), dimension, x: scope.readInt32BE(o), y: scope.readInt32BE(o + 4), z: scope.readInt32BE(o + 8) };
}

/**
 * Modo de juego guardado del jugador (0 supervivencia, 3 espectador…). En SENOSDEATH III quien muere pasa a
 * espectador y quien es revivido vuelve a supervivencia: es la forma fiable de saber quién sigue en la partida.
 */
export function gamemodeItem(uuid: string, gz: Buffer, at: Date): Item | null {
  let nbt: Buffer;
  try {
    nbt = zlib.gunzipSync(gz);
  } catch {
    return null; // el servidor lo estaba escribiendo
  }
  const i = nbt.indexOf(GAMEMODE_TAG);
  if (i < 0 || i + GAMEMODE_TAG.length + 4 > nbt.length) return null;
  const mode = nbt.readInt32BE(i + GAMEMODE_TAG.length);
  if (mode < 0 || mode > 3) return null;
  // Vida guardada: quien se queda en la pantalla de muerte sigue «en supervivencia» pero con 0 de vida.
  const h = nbt.indexOf(HEALTH_TAG);
  const health = h >= 0 && h + HEALTH_TAG.length + 4 <= nbt.length ? nbt.readFloatBE(h + HEALTH_TAG.length) : null;
  return { type: "gamemode", uuid, at: at.toISOString(), mode, alive: health === null ? null : health > 0 };
}

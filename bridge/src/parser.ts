// Lector del registro del servidor vanilla. Solo observa: nunca escribe nada en el juego.
// PRIVACIDAD: las líneas de chat se descartan aquí mismo y no se guardan ni se envían.

import en from "./lang/en-26.3.json" with { type: "json" };
import es from "./lang/death-es.json" with { type: "json" };
import mobs from "./lang/mobs-es.json" with { type: "json" };

export type Parsed =
  | { kind: "uuid"; name: string; uuid: string }
  | { kind: "join"; time: string; name: string }
  | { kind: "leave"; time: string; name: string }
  | {
      kind: "death"; time: string; name: string; deathKey: string;
      killer: string | null; killerIsPlayer: boolean; weapon: string | null;
      messageEn: string; messageEs: string;
    }
  | { kind: "advancement"; time: string; name: string; advKind: "task" | "goal" | "challenge"; title: string }
  | { kind: "server"; time: string; state: "started" | "stopping" };

const NAME = "[A-Za-z0-9_]{1,16}";
const LINE = /^\[(\d\d:\d\d:\d\d)\] \[([^\]]+?)\/(INFO|WARN|ERROR)\]: (.*)$/;
const UUID_LINE = new RegExp(`^UUID of player (${NAME}) is ([0-9a-f-]{36})$`);

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Convierte «%1$s was shot by %2$s using %3$s» en una expresión regular anclada. */
function templateToRegex(tpl: string): RegExp {
  let out = "";
  let last = 0;
  for (const m of tpl.matchAll(/%(\d)\$s|%s/g)) {
    out += escapeRe(tpl.slice(last, m.index));
    const n = m[1] ?? "1";
    // %1 = víctima (un nick válido); el resto puede ser cualquier texto (nombres de criaturas u objetos renombrados)
    out += n === "1" ? `(?<a1>${NAME})` : `(?<a${n}>.+?)`;
    last = m.index! + m[0].length;
  }
  out += escapeRe(tpl.slice(last));
  return new RegExp(`^${out}$`);
}

type DeathRule = { keys: string[]; re: RegExp; literal: number; tpl: string };

// Varias claves comparten texto (p. ej. death.attack.mob y death.attack.player): se agrupan.
const byTemplate = new Map<string, string[]>();
for (const [key, tpl] of Object.entries(en.death as Record<string, string>)) {
  byTemplate.set(tpl, [...(byTemplate.get(tpl) ?? []), key]);
}
const DEATH_RULES: DeathRule[] = [...byTemplate.entries()]
  .map(([tpl, keys]) => ({ keys, tpl, re: templateToRegex(tpl), literal: tpl.replace(/%(\d\$)?s/g, "").length }))
  // Las plantillas más específicas (más texto fijo) se prueban primero
  .sort((a, b) => b.literal - a.literal);

const JOIN = new RegExp(`^(${NAME}) joined the game$`);
const LEAVE = new RegExp(`^(${NAME}) left the game$`);
const ADV: [RegExp, "task" | "goal" | "challenge"][] = [
  [new RegExp(`^(${NAME}) has made the advancement \\[(.+)\\]$`), "task"],
  [new RegExp(`^(${NAME}) has reached the goal \\[(.+)\\]$`), "goal"],
  [new RegExp(`^(${NAME}) has completed the challenge \\[(.+)\\]$`), "challenge"],
];

/**
 * Quita los adornos de equipo que el servidor añade al nombre («[Miembro] Nick  🏅🏅    » → «Nick»).
 * Solo se aplica a mensajes del sistema, y solo alrededor de nicks conocidos.
 */
export function undecorate(text: string, knownPlayers: ReadonlySet<string>): string {
  let out = text;
  for (const name of knownPlayers) {
    if (!out.includes(name)) continue;
    const re = new RegExp(`(?:\\[[^\\[\\]]{1,32}\\] )?(?<![A-Za-z0-9_])${name}(?![A-Za-z0-9_])((?:[ \\t]+[^\\x00-\\x7f]+)+[ \\t]*)?`, "g");
    out = out.replace(re, (_m, suffix) => (suffix ? `${name} ` : name));
  }
  return out.trimEnd();
}

function stripBrackets(s: string | undefined): string | null {
  if (!s) return null;
  return s.replace(/^\[(.*)\]$/, "$1");
}

export function translateKiller(killer: string | null, isPlayer: boolean): string | null {
  if (!killer) return null;
  if (isPlayer) return killer;
  return (mobs as Record<string, string>)[killer] ?? killer;
}

export function deathMessageEs(key: string, name: string, killer: string | null, isPlayer: boolean, weapon: string | null): string {
  const tpl = (es as Record<string, string>)[key] ?? (es as Record<string, string>)["unknown"];
  return tpl
    .replace("{1}", name)
    .replace("{2}", translateKiller(killer, isPlayer) ?? "algo")
    .replace("{3}", weapon ?? "algo");
}

/**
 * Analiza una línea del log.
 * @param knownPlayers nicks conocidos (whitelist/usercache). Una muerte solo es válida si la víctima está aquí.
 */
export function parseLine(line: string, knownPlayers: ReadonlySet<string>): Parsed | null {
  const m = LINE.exec(line.trimEnd());
  if (!m) return null;
  const [, time, thread, , raw] = m;
  // Desde 26.3 los mensajes del sistema (entradas, muertes, logros) llevan este prefijo. El chat de los
  // jugadores nunca lo lleva, así que no sirve para colar nada.
  const msg = raw.startsWith("System chat: ") ? undecorate(raw.slice(13), knownPlayers) : raw;

  if (thread.startsWith("User Authenticator")) {
    const u = UUID_LINE.exec(msg);
    return u ? { kind: "uuid", name: u[1], uuid: u[2] } : null;
  }
  // Todo lo que nos interesa lo emite el hilo principal del servidor.
  if (thread !== "Server thread") return null;

  // Chat y comandos: «<Nick> …», «[Not Secure] <Nick> …», «[Nick] …» (/say), «* Nick …» (/me),
  // «[Nick: …]» (comandos). Ninguno empieza por un nick «desnudo», así que nunca pueden pasar
  // por una muerte. Se descartan sin guardar.
  const first = msg.charCodeAt(0);
  if (first === 60 /* < */ || first === 91 /* [ */ || first === 42 /* * */) return null;

  if (msg.startsWith("Done (") && msg.includes('For help, type "help"')) return { kind: "server", time, state: "started" };
  if (msg === "Stopping server") return { kind: "server", time, state: "stopping" };

  const j = JOIN.exec(msg);
  if (j) return { kind: "join", time, name: j[1] };
  const l = LEAVE.exec(msg);
  if (l) return { kind: "leave", time, name: l[1] };

  for (const [re, advKind] of ADV) {
    const a = re.exec(msg);
    if (a) return knownPlayers.has(a[1]) ? { kind: "advancement", time, name: a[1], advKind, title: a[2] } : null;
  }

  // Muertes: la línea debe empezar por un jugador conocido (salvo las dos plantillas que empiezan por el asesino).
  const firstWord = msg.slice(0, msg.indexOf(" ") === -1 ? msg.length : msg.indexOf(" "));
  for (const rule of DEATH_RULES) {
    const d = rule.re.exec(msg);
    if (!d?.groups) continue;
    const name = d.groups.a1;
    if (!knownPlayers.has(name)) continue;
    if (!rule.tpl.startsWith("%2$s") && firstWord !== name) continue;
    const killer = d.groups.a2 ?? null;
    const weapon = stripBrackets(d.groups.a3);
    const killerIsPlayer = killer !== null && knownPlayers.has(killer);
    // Si la plantilla es ambigua (criatura o jugador), se decide por quién es el asesino.
    let key = rule.keys[0];
    if (rule.keys.length > 1) {
      const playerKey = rule.keys.find((k) => /\.player(\.item)?$/.test(k));
      const mobKey = rule.keys.find((k) => !/\.player(\.item)?$/.test(k));
      key = (killerIsPlayer ? playerKey : mobKey) ?? key;
    }
    return {
      kind: "death", time, name, deathKey: key, killer, killerIsPlayer, weapon,
      messageEn: msg, messageEs: deathMessageEs(key, name, killer, killerIsPlayer, weapon),
    };
  }
  return null;
}

/** Para las pruebas: genera una línea de log a partir de una plantilla. */
export function renderTemplate(tpl: string, a1: string, a2: string, a3: string): string {
  return tpl.replace(/%1\$s|%s/g, a1).replace(/%2\$s/g, a2).replace(/%3\$s/g, a3);
}

export const DEATH_TEMPLATES = en.death as Record<string, string>;
export const DEATH_ES = es as Record<string, string>;

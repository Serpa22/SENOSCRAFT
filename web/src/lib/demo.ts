// DATOS DE DEMOSTRACIÓN — Fase 1 (dirección visual).
// La web los enseña solo mientras la edición no tenga jugadores reales en Supabase (puente sin conectar).

export type Dimension = "overworld" | "nether" | "end";

export type Player = {
  name: string;
  alive: boolean;
  online: boolean;
  dimension?: Dimension;
  hours: number;
  /** Puesto de eliminación (12 = primero en caer). */
  place?: number;
  cause?: string;
  diedAt?: string;
  title: string;
  /** UUID de Minecraft: con él se pide la skin real. */
  uuid?: string;
  mobKills: number;
  playerKills: number;
  /** Distancia recorrida, en km. */
  km: number;
  killer?: string;
  /** Inicio de la sesión en curso, si está conectado. */
  sessionStart?: string;
  lastSeen?: string;
};

export type Mission = {
  id: string;
  title: string;
  description?: string;
  reward?: string;
  kind: "advancement" | "stat" | "manual";
  startsAt?: string;
  endsAt?: string;
  done: { name: string; at: string }[];
  progress: { name: string; pct: number }[];
};

export type FeedEvent = {
  id: string;
  type: "join" | "leave" | "death" | "advancement" | "mission" | "winner" | "revive";
  player: string;
  text: string;
  at: number;
  /** Título original del logro (en inglés), para reconocer hitos. */
  ref?: string;
};

export const EDITION_START = "2026-12-01T18:00:00+01:00";
export const MAX_PLAYERS = 12;

const BASE: Omit<Player, "mobKills" | "playerKills" | "km">[] = [
  { name: "Serpainer", alive: true, online: true, dimension: "overworld", hours: 14.2, title: "El anfitrión" },
  { name: "Kraviz", alive: true, online: true, dimension: "nether", hours: 16.8, title: "Sin miedo, sin casco" },
  { name: "Nuvia_", alive: true, online: true, dimension: "overworld", hours: 11.4, title: "La arquitecta" },
  { name: "ElTitoRafa", alive: true, online: false, hours: 9.7, title: "Minero de guardia" },
  { name: "Morgath", alive: true, online: true, dimension: "overworld", hours: 13.1, title: "Duerme con armadura" },
  { name: "Pixelina", alive: true, online: false, hours: 7.9, title: "Granjera letal" },
  { name: "Zurdok", alive: true, online: true, dimension: "nether", hours: 12.6, title: "Explorador temerario" },
  { name: "LaJefa99", alive: true, online: false, hours: 8.3, title: "Manda y no cava" },
  { name: "Txema_MC", alive: true, online: false, hours: 6.5, title: "Llegó tarde, sigue vivo" },
  {
    name: "Vexon", alive: false, online: false, hours: 9.1, place: 10, title: "Creía que había agua",
    cause: "Se cayó desde un lugar alto", diedAt: "2026-12-03T17:40:00+01:00",
  },
  {
    name: "MadreMia", alive: false, online: false, hours: 4.4, place: 11, title: "Abrió la puerta de noche",
    cause: "Fue asesinada por un zombi", diedAt: "2026-12-02T23:12:00+01:00",
  },
  {
    name: "Bolillo", alive: false, online: false, hours: 0.8, place: 12, title: "47 minutos de gloria",
    cause: "Intentó nadar en lava", diedAt: "2026-12-01T18:47:00+01:00",
  },
];

export const PLAYERS: Player[] = BASE.map((p) => {
  const h = hash(p.name);
  return {
    ...p,
    // La cuenta del anfitrión existe de verdad: sirve para enseñar cómo se ven las skins reales.
    uuid: p.name === "Serpainer" ? "b5cbd72b83d441f3bef1d784923f2d9e" : undefined,
    mobKills: Math.round(p.hours * (6 + (h % 9))),
    playerKills: 0,
    km: Math.round(p.hours * (1.2 + ((h >>> 5) % 10) / 10) * 10) / 10,
    killer: p.name === "MadreMia" ? "zombi" : undefined,
  };
});

/** Crónica de demostración (fechas fijas). */
export const DEMO_TIMELINE: FeedEvent[] = ([
  ["death", "Vexon", "se cayó desde un lugar alto · ELIMINADO #10", "2026-12-03T17:40:00+01:00"],
  ["advancement", "Kraviz", "ha conseguido el logro «Tenemos que ir más profundo»", "2026-12-03T12:05:00+01:00"],
  ["mission", "Morgath", "ha completado la misión «Armadura completa de hierro»", "2026-12-03T00:31:00+01:00"],
  ["death", "MadreMia", "fue asesinada por un zombi · ELIMINADO #11", "2026-12-02T23:12:00+01:00"],
  ["advancement", "Morgath", "ha conseguido el logro «¡Diamantes!»", "2026-12-02T21:48:00+01:00"],
  ["mission", "Nuvia_", "ha completado la misión «Primera noche bajo techo»", "2026-12-02T07:02:00+01:00"],
  ["advancement", "Zurdok", "ha conseguido el logro «Consigue una mejora»", "2026-12-01T20:15:00+01:00"],
  ["death", "Bolillo", "intentó nadar en lava · ELIMINADO #12", "2026-12-01T18:47:00+01:00"],
  ["advancement", "Serpainer", "ha conseguido el logro «Edad de Piedra»", "2026-12-01T18:22:00+01:00"],
] as const).map(([type, player, text, at], i) => ({ id: `d${i}`, type, player, text, at: new Date(at).getTime() }));

export const DEMO_MISSIONS: Mission[] = [
  {
    id: "m1", title: "Primera noche bajo techo", kind: "manual", reward: "Presumir en el grupo",
    description: "Sobrevive a la primera noche dentro de algo que se pueda llamar casa.",
    done: ["Nuvia_", "Serpainer", "Morgath", "Kraviz", "Zurdok", "ElTitoRafa"].map((name) => ({ name, at: "2026-12-02T07:02:00+01:00" })),
    progress: [],
  },
  {
    id: "m2", title: "Armadura completa de hierro", kind: "advancement", reward: "Un pico de diamante de los admins",
    description: "Ponte las cuatro piezas. Sí, las botas también cuentan.",
    done: [{ name: "Morgath", at: "2026-12-03T00:31:00+01:00" }],
    progress: [],
  },
  {
    id: "m3", title: "Cazador de zombis", kind: "stat", reward: "Título «Exterminador»",
    description: "Acaba con 100 zombis sin que ninguno acabe contigo.",
    done: [],
    progress: [{ name: "Kraviz", pct: 64 }, { name: "Morgath", pct: 41 }, { name: "Serpainer", pct: 37 }, { name: "Zurdok", pct: 22 }],
  },
  {
    id: "m4", title: "???", kind: "manual", startsAt: "2026-12-10T18:00:00+01:00",
    done: [], progress: [],
  },
];

export const SEED_EVENTS: Omit<FeedEvent, "id" | "at">[] = [
  { type: "join", player: "Zurdok", text: "ha entrado al servidor" },
  { type: "advancement", player: "Kraviz", text: "ha conseguido el logro «Tenemos que ir más profundo»" },
  { type: "mission", player: "Nuvia_", text: "ha completado la misión «Primera noche bajo techo»" },
  { type: "death", player: "Vexon", text: "se cayó desde un lugar alto · ELIMINADO #10" },
  { type: "leave", player: "Pixelina", text: "ha salido del servidor" },
  { type: "advancement", player: "Morgath", text: "ha conseguido el logro «¡Diamantes!»" },
];

export const AMBIENT_EVENTS: Omit<FeedEvent, "id" | "at">[] = [
  { type: "advancement", player: "Serpainer", text: "ha conseguido el logro «Encantador»" },
  { type: "join", player: "ElTitoRafa", text: "ha entrado al servidor" },
  { type: "advancement", player: "Zurdok", text: "ha conseguido el logro «Una pésima estrategia»" },
  { type: "mission", player: "Morgath", text: "ha completado la misión «Armadura completa de hierro»" },
  { type: "leave", player: "ElTitoRafa", text: "ha salido del servidor" },
  { type: "advancement", player: "Nuvia_", text: "ha conseguido el logro «Domador de bestias»" },
];

export const DEMO_DEATH_CAUSES = [
  "Fue reventado por un creeper",
  "Fue disparado por un esqueleto",
  "Se ahogó mirando el inventario",
  "Descubrió que el suelo era lava",
  "Fue empujado al vacío por un enderman",
];

export function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function formatAgo(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d} d ${h} h ${m} min`;
  if (h > 0) return `${h} h ${m} min`;
  if (m > 0) return `${m} min ${sec} s`;
  return `${sec} s`;
}

export function formatSurvived(fromIso: string, toIso: string): string {
  return formatAgo(new Date(toIso).getTime() - new Date(fromIso).getTime());
}

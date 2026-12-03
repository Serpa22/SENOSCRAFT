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
};

export type FeedEvent = {
  id: string;
  type: "join" | "leave" | "death" | "advancement" | "mission" | "winner";
  player: string;
  text: string;
  at: number;
};

export const EDITION_START = "2026-12-01T18:00:00+01:00";
export const MAX_PLAYERS = 12;

export const PLAYERS: Player[] = [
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

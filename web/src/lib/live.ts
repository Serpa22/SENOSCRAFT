// Datos reales de la edición activa, leídos de Supabase con la clave publicable (RLS: solo lo público).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Dimension, FeedEvent, Player } from "./demo";

export const ACTIVE_SLUG = "senosdeath-iii";
/** Sin latido del puente durante este tiempo, la web avisa de que ha perdido el contacto. */
export const STALE_MS = 90_000;

export type Snapshot = {
  editionId: string;
  editionStart: string | null;
  players: Player[];
  events: FeedEvent[];
  advancements: number;
  bridgeSeenAt: number | null;
  winnerName: string | null;
};

const ADV: Record<string, string> = { task: "el logro", goal: "el objetivo", challenge: "el desafío" };

/** «bravo murió a manos de un zombi» → «murió a manos de un zombi» */
function withoutName(message: string | null | undefined, name: string): string {
  const m = (message ?? "").trim();
  if (!m) return "cayó sin testigos";
  return m.toLowerCase().startsWith(name.toLowerCase() + " ") ? m.slice(name.length + 1) : m;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type EventRow = { id: number; type: string; data: Record<string, unknown> | null; at: string; players: { name: string } | { name: string }[] | null };

function toFeed(r: EventRow): FeedEvent | null {
  const p = Array.isArray(r.players) ? r.players[0] : r.players;
  if (!p) return null;
  const d = r.data ?? {};
  let text: string;
  switch (r.type) {
    case "join": text = "ha entrado al servidor"; break;
    case "leave": text = "ha salido del servidor"; break;
    case "advancement": text = `ha conseguido ${ADV[String(d.kind)] ?? "el logro"} «${String(d.title ?? "?")}»`; break;
    case "mission": text = `ha completado la misión «${String(d.title ?? "?")}»`; break;
    case "winner": text = "es el último en pie. Fin de la edición."; break;
    case "death":
      text = withoutName(d.message_es as string, p.name) + (d.place ? ` · ELIMINADO #${d.place}` : "");
      break;
    default: return null;
  }
  return { id: `r${r.id}`, type: r.type as FeedEvent["type"], player: p.name, text, at: new Date(r.at).getTime() };
}

export async function fetchSnapshot(db: SupabaseClient): Promise<Snapshot | null> {
  const ed = await db.from("editions").select("id, starts_at, winner_player_id").eq("slug", ACTIVE_SLUG).maybeSingle();
  if (ed.error || !ed.data) return null;
  const id = ed.data.id as string;
  const winnerId = ed.data.winner_player_id as string | null;

  const [roster, events, adv, status] = await Promise.all([
    db.from("v_roster").select("player_id, name, status, elimination_place, eliminated_at, online, dimension, hours_played, death_message").eq("edition_id", id),
    db.from("events").select("id, type, data, at, players(name)").eq("edition_id", id).order("at", { ascending: false }).limit(12),
    db.from("events").select("id", { count: "exact", head: true }).eq("edition_id", id).eq("type", "advancement"),
    db.from("server_status").select("bridge_seen_at").eq("edition_id", id).maybeSingle(),
  ]);
  if (roster.error || events.error) return null;

  const players: Player[] = (roster.data ?? []).map((r) => {
    const alive = r.status !== "eliminated";
    return {
      name: r.name,
      alive,
      online: alive && !!r.online,
      dimension: (r.dimension ?? undefined) as Dimension | undefined,
      hours: Number(r.hours_played ?? 0),
      place: r.elimination_place ?? undefined,
      cause: alive ? undefined : capital(withoutName(r.death_message, r.name)),
      diedAt: r.eliminated_at ?? undefined,
      title: "",
    };
  });
  // Vivos primero (por horas), después los caídos del último al primero.
  players.sort((a, b) =>
    a.alive !== b.alive ? (a.alive ? -1 : 1) : a.alive ? b.hours - a.hours : (a.place ?? 0) - (b.place ?? 0));

  const winnerRow = winnerId && (roster.data ?? []).find((r) => r.player_id === winnerId);
  return {
    editionId: id,
    editionStart: ed.data.starts_at,
    players,
    events: ((events.data ?? []) as EventRow[]).map(toFeed).filter((e): e is FeedEvent => e !== null),
    advancements: adv.count ?? 0,
    bridgeSeenAt: status.data?.bridge_seen_at ? new Date(status.data.bridge_seen_at).getTime() : null,
    winnerName: (winnerRow && winnerRow.name) || null,
  };
}

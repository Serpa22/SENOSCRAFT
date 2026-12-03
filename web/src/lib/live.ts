// Datos reales de la edición activa, leídos de Supabase con la clave publicable (RLS: solo lo público).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Dimension, FeedEvent, Mission, Player } from "./demo";
import { advancementEs } from "./adv-es";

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
    case "advancement": text = `ha conseguido ${ADV[String(d.kind)] ?? "el logro"} «${advancementEs(String(d.title ?? "?"))}»`; break;
    case "mission": text = `ha completado la misión «${String(d.title ?? "?")}»`; break;
    case "revive": text = "ha regresado del abismo. Vuelve a la partida."; break;
    case "winner": text = "es el último en pie. Fin de la edición."; break;
    case "death":
      text = withoutName(d.message_es as string, p.name) + (d.place ? ` · ELIMINADO #${d.place}` : "");
      break;
    default: return null;
  }
  return {
    id: `r${r.id}`, type: r.type as FeedEvent["type"], player: p.name, text, at: new Date(r.at).getTime(),
    ref: r.type === "advancement" ? String(d.title ?? "") : undefined,
  };
}

export async function fetchSnapshot(db: SupabaseClient): Promise<Snapshot | null> {
  const ed = await db.from("editions").select("id, starts_at, winner_player_id").eq("slug", ACTIVE_SLUG).maybeSingle();
  if (ed.error || !ed.data) return null;
  const id = ed.data.id as string;
  const winnerId = ed.data.winner_player_id as string | null;

  const [roster, events, adv, status] = await Promise.all([
    db.from("v_roster").select("player_id, name, status, elimination_place, eliminated_at, online, dimension, hours_played, death_message, killer, mob_kills, player_kills, distance_cm, session_started_at, last_seen").eq("edition_id", id),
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
      uuid: r.player_id,
      mobKills: Number(r.mob_kills ?? 0),
      playerKills: Number(r.player_kills ?? 0),
      km: Math.round(Number(r.distance_cm ?? 0) / 10_000) / 10,
      killer: r.killer ?? undefined,
      sessionStart: (alive && r.online && r.session_started_at) || undefined,
      lastSeen: r.last_seen ?? undefined,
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

/** Eventos de la edición (o de un jugador), del más reciente al más antiguo. */
export async function fetchEvents(
  db: SupabaseClient, editionId: string,
  opts: { player?: string; types?: FeedEvent["type"][]; limit?: number },
): Promise<FeedEvent[] | null> {
  let q = db.from("events")
    .select(opts.player ? "id, type, data, at, players!inner(name)" : "id, type, data, at, players(name)")
    .eq("edition_id", editionId);
  if (opts.types) q = q.in("type", opts.types);
  if (opts.player) q = q.eq("players.name", opts.player);
  const res = await q.order("at", { ascending: false }).limit(opts.limit ?? 100);
  if (res.error) return null;
  return ((res.data ?? []) as unknown as EventRow[]).map(toFeed).filter((e): e is FeedEvent => e !== null);
}

type MissionRow = {
  id: string; title: string; description: string | null; reward: string | null; type: Mission["kind"];
  starts_at: string | null; ends_at: string | null;
  mission_progress: { progress: number; target: number; completed_at: string | null; players: { name: string } | { name: string }[] | null }[];
};

export async function fetchMissions(db: SupabaseClient, editionId: string): Promise<Mission[] | null> {
  const res = await db.from("missions")
    .select("id, title, description, reward, type, starts_at, ends_at, mission_progress(progress, target, completed_at, players(name))")
    .eq("edition_id", editionId).order("sort");
  if (res.error) return null;
  return ((res.data ?? []) as unknown as MissionRow[]).map((m) => {
    const rows = (m.mission_progress ?? []).map((r) => ({ ...r, name: (Array.isArray(r.players) ? r.players[0] : r.players)?.name }))
      .filter((r): r is typeof r & { name: string } => !!r.name);
    return {
      id: m.id, title: m.title, description: m.description ?? undefined, reward: m.reward ?? undefined, kind: m.type,
      startsAt: m.starts_at ?? undefined, endsAt: m.ends_at ?? undefined,
      done: rows.filter((r) => r.completed_at).map((r) => ({ name: r.name, at: r.completed_at! }))
        .sort((a, b) => a.at.localeCompare(b.at)),
      progress: rows.filter((r) => !r.completed_at && r.progress > 0)
        .map((r) => ({ name: r.name, pct: Math.min(99, Math.round((r.progress / Math.max(1, r.target)) * 100)) }))
        .sort((a, b) => b.pct - a.pct),
    };
  });
}

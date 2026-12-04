"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  AMBIENT_EVENTS, DEMO_DEATH_CAUSES, EDITION_START, FeedEvent, PLAYERS, Player, SEED_EVENTS,
} from "@/lib/demo";
import { STALE_MS, type Snapshot, fetchSnapshot } from "@/lib/live";
import { supabase } from "@/lib/supabase";

type Store = {
  /** «demo» mientras la edición no tenga jugadores reales en la base de datos. */
  mode: "demo" | "live";
  players: Player[];
  events: FeedEvent[];
  total: number;
  alive: number;
  online: number;
  lastDeathAt: number | null;
  editionStart: string;
  /** Identificador de la edición en la base de datos; null en modo demostración. */
  editionId: string | null;
  advancements: number;
  /** false si hace más de 90 s que el puente no da señales (solo en modo real). */
  serverLinked: boolean;
  elimination: Player | null;
  winner: Player | null;
  simulateElimination: () => void;
  dismissElimination: () => void;
  /** Reloj del cliente; null hasta montar (evita desajustes de hidratación). */
  now: number | null;
};

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("StoreProvider ausente");
  return s;
}

/** `initial`: lo último que se sabía al generar la página; así el HTML ya llega con datos reales y no con la demostración. */
export function StoreProvider({ children, initial = null }: { children: React.ReactNode; initial?: Snapshot | null }) {
  const seed = initial && initial.players.length > 0 ? initial : null;
  const [mode, setMode] = useState<"demo" | "live">(seed ? "live" : "demo");
  const [players, setPlayers] = useState<Player[]>(seed?.players ?? PLAYERS);
  const [events, setEvents] = useState<FeedEvent[]>(seed?.events ?? []);
  const [elimination, setElimination] = useState<Player | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [live, setLive] = useState({
    editionStart: seed?.editionStart ?? EDITION_START, advancements: seed?.advancements ?? 47, bridgeSeenAt: seed?.bridgeSeenAt ?? null as number | null,
    winnerName: seed?.winnerName ?? null as string | null, editionId: seed?.editionId ?? null as string | null,
  });
  /** false mientras solo se tiene la foto con la que se generó la página (puede tener unos minutos). */
  const [synced, setSynced] = useState(false);
  const seq = useRef(0);
  const ambient = useRef(0);
  /** Eliminados ya conocidos: para avisar solo de las muertes que ocurren con la página abierta. */
  const fallen = useRef<Set<string> | null>(null);

  const push = useCallback((e: Omit<FeedEvent, "id" | "at">, at = Date.now()) => {
    seq.current += 1;
    const ev: FeedEvent = { ...e, id: `e${seq.current}`, at };
    setEvents((prev) => [ev, ...prev].slice(0, 12));
  }, []);

  // Reloj
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza con el reloj del cliente
    setNow(Date.now());
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(clock);
  }, []);

  // Datos reales: Realtime + sondeo cada 30 s por si el canal se cae.
  useEffect(() => {
    const db = supabase();
    if (!db) return;
    let cancelled = false;
    let timer = 0;

    const load = async () => {
      const snap = await fetchSnapshot(db).catch(() => null);
      if (cancelled || !snap || snap.players.length === 0) return;
      const dead = snap.players.filter((p) => !p.alive);
      if (fallen.current) {
        const fresh = dead.filter((p) => !fallen.current!.has(p.name));
        if (fresh.length) setElimination(fresh.sort((a, b) => (a.place ?? 0) - (b.place ?? 0))[0]);
      }
      fallen.current = new Set(dead.map((p) => p.name));
      setMode("live");
      setSynced(true);
      setPlayers(snap.players);
      setEvents(snap.events);
      setLive({
        editionStart: snap.editionStart ?? EDITION_START, advancements: snap.advancements,
        bridgeSeenAt: snap.bridgeSeenAt, winnerName: snap.winnerName, editionId: snap.editionId,
      });
    };
    const soon = () => { clearTimeout(timer); timer = window.setTimeout(load, 250); };

    load();
    const poll = setInterval(() => { if (!document.hidden) load(); }, 30_000);
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", onVisible);
    const channel = db.channel("senos-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "events" }, soon)
      .on("postgres_changes", { event: "*", schema: "public", table: "edition_players" }, soon)
      .on("postgres_changes", { event: "*", schema: "public", table: "server_status" }, soon)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "editions" }, soon)
      .subscribe();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
      db.removeChannel(channel);
    };
  }, []);

  // Feed de demostración
  useEffect(() => {
    if (mode !== "demo") return;
    const t0 = Date.now();
    [...SEED_EVENTS].reverse().forEach((e, i) => push(e, t0 - (SEED_EVENTS.length - i) * 7 * 60000));
    const feed = setInterval(() => {
      if (document.hidden) return;
      push(AMBIENT_EVENTS[ambient.current % AMBIENT_EVENTS.length]);
      ambient.current += 1;
    }, 6500);
    return () => clearInterval(feed);
  }, [mode, push]);

  const simulateElimination = useCallback(() => {
    if (mode !== "demo") return;
    const alive = players.filter((p) => p.alive);
    if (alive.length <= 1) return;
    // Nunca el anfitrión en la demo: sería de mal gusto.
    const pool = alive.filter((p) => p.name !== "Serpainer");
    const victim = pool[Math.floor(Math.random() * pool.length)];
    const cause = DEMO_DEATH_CAUSES[Math.floor(Math.random() * DEMO_DEATH_CAUSES.length)];
    const dead: Player = {
      ...victim, alive: false, online: false, dimension: undefined,
      place: alive.length, cause, diedAt: new Date().toISOString(),
    };
    setPlayers((prev) => prev.map((p) => (p.name === victim.name ? dead : p)));
    setElimination(dead);
    push({ type: "death", player: dead.name, text: `${cause.toLowerCase()} · ELIMINADO #${dead.place}` });
  }, [mode, players, push]);

  const value = useMemo<Store>(() => {
    const alivePlayers = players.filter((p) => p.alive);
    const deaths = players.filter((p) => p.diedAt).map((p) => new Date(p.diedAt!).getTime());
    const isLive = mode === "live";
    const winner = isLive
      ? players.find((p) => p.name === live.winnerName) ?? null
      : alivePlayers.length === 1 ? alivePlayers[0] : null;
    const linked = !isLive || now === null || !synced || (live.bridgeSeenAt !== null && now - live.bridgeSeenAt < STALE_MS);
    return {
      mode,
      players,
      events,
      total: players.length,
      alive: alivePlayers.length,
      // Sin contacto con el servidor no sabemos quién está dentro: mejor no afirmarlo.
      online: linked ? players.filter((p) => p.online).length : 0,
      lastDeathAt: deaths.length ? Math.max(...deaths) : null,
      editionStart: live.editionStart,
      editionId: isLive ? live.editionId : null,
      advancements: live.advancements,
      serverLinked: linked,
      elimination,
      winner,
      simulateElimination,
      dismissElimination: () => setElimination(null),
      now,
    };
  }, [mode, players, events, elimination, simulateElimination, now, live, synced]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

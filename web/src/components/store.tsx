"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  AMBIENT_EVENTS, DEMO_DEATH_CAUSES, FeedEvent, PLAYERS, Player, SEED_EVENTS,
} from "@/lib/demo";

type Store = {
  players: Player[];
  events: FeedEvent[];
  alive: number;
  online: number;
  lastDeathAt: number;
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

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [players, setPlayers] = useState<Player[]>(PLAYERS);
  const [events, setEvents] = useState<FeedEvent[]>([]);
  const [elimination, setElimination] = useState<Player | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const seq = useRef(0);
  const ambient = useRef(0);

  const push = useCallback((e: Omit<FeedEvent, "id" | "at">, at = Date.now()) => {
    seq.current += 1;
    const ev: FeedEvent = { ...e, id: `e${seq.current}`, at };
    setEvents((prev) => [ev, ...prev].slice(0, 12));
  }, []);

  useEffect(() => {
    const t0 = Date.now();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza con el reloj/DOM del cliente
    setNow(t0);
    [...SEED_EVENTS].reverse().forEach((e, i) => push(e, t0 - (SEED_EVENTS.length - i) * 7 * 60000));
    const clock = setInterval(() => setNow(Date.now()), 1000);
    const feed = setInterval(() => {
      if (document.hidden) return;
      push(AMBIENT_EVENTS[ambient.current % AMBIENT_EVENTS.length]);
      ambient.current += 1;
    }, 6500);
    return () => {
      clearInterval(clock);
      clearInterval(feed);
    };
  }, [push]);

  const simulateElimination = useCallback(() => {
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
  }, [players, push]);

  const value = useMemo<Store>(() => {
    const alivePlayers = players.filter((p) => p.alive);
    const lastDeathAt = Math.max(
      ...players.filter((p) => p.diedAt).map((p) => new Date(p.diedAt!).getTime()),
    );
    return {
      players,
      events,
      alive: alivePlayers.length,
      online: players.filter((p) => p.online).length,
      lastDeathAt,
      elimination,
      winner: alivePlayers.length === 1 ? alivePlayers[0] : null,
      simulateElimination,
      dismissElimination: () => setElimination(null),
      now,
    };
  }, [players, events, elimination, simulateElimination, now]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

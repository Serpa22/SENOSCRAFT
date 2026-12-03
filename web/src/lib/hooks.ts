"use client";

import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/components/store";
import { DEMO_MISSIONS, DEMO_TIMELINE, FeedEvent, Mission } from "./demo";
import { fetchEvents, fetchMissions } from "./live";
import { supabase } from "./supabase";

type EventOpts = { player?: string; types?: FeedEvent["type"][]; limit?: number };

/** Eventos de la edición (reales, o de demostración). null mientras cargan. Se refrescan con cada novedad del feed. */
export function useEditionEvents(opts: EventOpts): FeedEvent[] | null {
  const { mode, editionId, events } = useStore();
  const [rows, setRows] = useState<FeedEvent[] | null>(null);
  const head = events[0]?.id;
  const key = JSON.stringify(opts);

  useEffect(() => {
    const db = supabase();
    if (mode !== "live" || !editionId || !db) return;
    let off = false;
    fetchEvents(db, editionId, JSON.parse(key) as EventOpts).then((r) => { if (!off && r) setRows(r); });
    return () => { off = true; };
  }, [mode, editionId, head, key]);

  const demo = useMemo(() => {
    const o = JSON.parse(key) as EventOpts;
    return DEMO_TIMELINE
      .filter((e) => (!o.player || e.player === o.player) && (!o.types || o.types.includes(e.type)))
      .slice(0, o.limit ?? 100);
  }, [key]);

  return mode === "live" ? rows : demo;
}

export function useMissions(): Mission[] | null {
  const { mode, editionId, events } = useStore();
  const [rows, setRows] = useState<Mission[] | null>(null);
  const head = events[0]?.id;

  useEffect(() => {
    const db = supabase();
    if (mode !== "live" || !editionId || !db) return;
    let off = false;
    fetchMissions(db, editionId).then((r) => { if (!off && r) setRows(r); });
    return () => { off = true; };
  }, [mode, editionId, head]);

  return mode === "live" ? rows : DEMO_MISSIONS;
}

const DATE = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "Europe/Madrid" });
const TIME = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
const DAYKEY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" });

export const fmtDate = (ms: number | string) => DATE.format(new Date(ms));
export const fmtTime = (ms: number | string) => TIME.format(new Date(ms));
/** Clave AAAA-MM-DD en hora peninsular. */
export const dayKey = (ms: number | string) => DAYKEY.format(new Date(ms));
/** Día de la edición (1 = el día que empezó). */
export function editionDay(ms: number | string, start: string): number {
  const a = new Date(dayKey(start)).getTime();
  const b = new Date(dayKey(ms)).getTime();
  return Math.max(1, Math.round((b - a) / 86_400_000) + 1);
}

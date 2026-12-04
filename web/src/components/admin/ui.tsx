"use client";

import { useCallback, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

export type Db = SupabaseClient;
export type EditionRow = {
  id: string; slug: string; name: string; number: number; status: "active" | "archive" | "upcoming";
  starts_at: string | null; ends_at: string | null; max_players: number;
  palette: Record<string, string>; copy: Record<string, string>; winner_player_id: string | null;
};
export type Ctx = { db: Db; edition: EditionRow; editions: EditionRow[]; reloadEditions: () => Promise<void>; email: string };

export const input = "min-h-11 w-full border border-line-hi bg-abismo px-3 py-2 text-hueso outline-none placeholder:text-text-3 focus:border-accent";
export const small = "hud min-h-11 border border-line-hi px-3 !text-xs text-hueso transition-colors hover:border-accent hover:text-accent disabled:opacity-40";
export const danger = "hud min-h-11 border border-sangre/60 px-3 !text-xs text-sangre transition-colors hover:bg-sangre hover:text-abismo disabled:opacity-40";

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="hud !text-xs text-hueso">{label}</span>
      <span className="mt-1.5 block">{children}</span>
      {hint && <span className="mt-1 block text-sm text-text-3">{hint}</span>}
    </label>
  );
}

export function Card({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold uppercase">{title}</h2>
        {aside}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** Ejecuta una acción del panel y enseña si ha ido bien o el error tal cual lo da la base de datos. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const run = useCallback(async (fn: () => PromiseLike<{ error: { message: string } | null } | void>, done = "Guardado.") => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fn();
      if (r && r.error) { setMsg({ ok: false, text: r.error.message }); return false; }
      setMsg({ ok: true, text: done });
      return true;
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Algo ha fallado." });
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  const note = msg && (
    <p role="status" className={`mt-4 border px-3 py-2 text-sm ${msg.ok ? "border-vivo/50 text-vivo" : "border-sangre/60 text-sangre"}`}>
      {msg.ok ? msg.text : `No se ha podido: ${msg.text}`}
    </p>
  );
  return { busy, run, note };
}

/** Fecha de la base de datos ↔ campo datetime-local (hora del navegador). */
export const toLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export const fromLocal = (v: string) => (v ? new Date(v).toISOString() : null);
export const when = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "—";

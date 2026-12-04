"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { formatAgo } from "@/lib/demo";
import { fmtDate } from "@/lib/hooks";
import { ACTIVE_SLUG } from "@/lib/live";
import { supabase } from "@/lib/supabase";
import { Gallery } from "./Gallery";
import { useStore } from "./store";

type Edition = {
  id: string | null; slug: string; name: string; number: number; status: "active" | "archive" | "upcoming";
  startsAt: string | null; endsAt: string | null; maxPlayers: number;
  palette: { accent?: string; deep?: string; bg?: string }; copy: { tagline?: string; story?: string }; winnerId: string | null;
};
type Row = { player_id: string; name: string; status: string; elimination_place: number | null; hours_played: number; death_message: string | null };

/** Lo que se sabe de las dos primeras sin preguntar a la base de datos (así la página existe aunque esta falle). */
const KNOWN: Record<string, Pick<Edition, "name" | "number" | "palette" | "copy">> = {
  "senoscraft-i": { name: "Senoscraft I", number: 1, palette: { accent: "#8fd14f", deep: "#4b6b2a", bg: "#0b0f08" }, copy: { tagline: "Donde empezó todo" } },
  "senoscraft-ii": { name: "Senoscraft II", number: 2, palette: { accent: "#5fe1ff", deep: "#1f6f9c", bg: "#060c12" }, copy: { tagline: "La secuela que nadie pidió y todos jugaron" } },
};
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const HEX = /^#[0-9a-f]{6}$/i;

export function EditionArchive() {
  const slug = String(useParams().edicion ?? "");
  const { now } = useStore();
  const known = KNOWN[slug];
  const [ed, setEd] = useState<Edition | null | undefined>(undefined);
  const [roster, setRoster] = useState<Row[]>([]);

  useEffect(() => {
    const db = supabase();
    if (!db) { queueMicrotask(() => setEd(null)); return; }
    let off = false;
    db.from("editions").select("id, slug, name, number, status, starts_at, ends_at, max_players, palette, copy, winner_player_id")
      .eq("slug", slug).maybeSingle().then(async ({ data }) => {
        if (off) return;
        if (!data) { setEd(null); return; }
        setEd({
          id: data.id, slug: data.slug, name: data.name, number: data.number, status: data.status, startsAt: data.starts_at,
          endsAt: data.ends_at, maxPlayers: data.max_players, palette: data.palette ?? {}, copy: data.copy ?? {}, winnerId: data.winner_player_id,
        });
        const r = await db.from("v_roster").select("player_id, name, status, elimination_place, hours_played, death_message").eq("edition_id", data.id);
        if (!off && r.data) setRoster(r.data as Row[]);
      });
    return () => { off = true; };
  }, [slug]);

  if (ed === null && !known) {
    return (
      <main className="container-x grid min-h-[80svh] place-items-center pt-16 text-center">
        <div>
          <p className="hud hud-accent">Error 404</p>
          <h1 className="h-display mt-4 text-4xl">Esa edición no existe</h1>
          <Link href="/" className="btn btn-primary mt-8">Volver al inicio</Link>
        </div>
      </main>
    );
  }

  const name = ed?.name ?? known?.name ?? "";
  const number = ed?.number ?? known?.number ?? 0;
  const palette = { ...known?.palette, ...ed?.palette };
  const copy = { ...known?.copy, ...ed?.copy };
  const status = ed?.status ?? "archive";
  const vars: Record<string, string> = {};
  if (palette.accent && HEX.test(palette.accent)) { vars["--accent"] = palette.accent; vars["--accent-hot"] = palette.accent; vars["--accent-dim"] = palette.accent + "24"; }
  if (palette.deep && HEX.test(palette.deep)) vars["--accent-deep"] = palette.deep;

  // Clasificación final: el ganador (o los que quedaron vivos) arriba y después del último caído al primero.
  const standings = [...roster].sort((a, b) =>
    (a.status === "eliminated" ? 1 : 0) - (b.status === "eliminated" ? 1 : 0) || (a.elimination_place ?? 0) - (b.elimination_place ?? 0) || b.hours_played - a.hours_played);
  const winner = roster.find((r) => r.player_id === ed?.winnerId);
  const startsIn = status === "upcoming" && ed?.startsAt && now ? Date.parse(ed.startsAt) - now : null;
  const [first, ...rest] = name.split(" ");
  const sealed = status === "archive" && !copy.story && roster.length === 0;

  return (
    <main style={vars}>
      <header className="relative overflow-hidden border-b border-line pt-16">
        <div aria-hidden="true" className="absolute inset-0" style={{ background: "radial-gradient(ellipse 70% 90% at 80% 0%, color-mix(in srgb, var(--accent-deep) 45%, transparent), transparent 70%)" }} />
        {sealed && <><div className="tv-noise" aria-hidden="true" /><div className="scanlines opacity-40" aria-hidden="true" /></>}
        <div className="container-x relative py-12 sm:py-16">
          <p className="hud hud-accent">
            Edición {ROMAN[number] ?? number} · {status === "upcoming" ? "Próximamente" : status === "active" ? "En curso" : "Archivo"}
          </p>
          <h1 className="h-display mt-4 text-[clamp(2.25rem,9vw,6rem)]">
            {first} <span className="text-accent">{rest.join(" ")}</span>
          </h1>
          {copy.tagline && <p className="mt-4 max-w-xl text-lg text-text-2">{copy.tagline}</p>}
          {(ed?.startsAt || ed?.endsAt) && (
            <p className="hud mt-6 !text-xs text-hueso">
              {ed.startsAt && `Desde el ${fmtDate(ed.startsAt)} de ${new Date(ed.startsAt).getFullYear()}`}
              {ed.endsAt && ` · hasta el ${fmtDate(ed.endsAt)} de ${new Date(ed.endsAt).getFullYear()}`}
            </p>
          )}
          {slug === ACTIVE_SLUG || status === "active" ? (
            <Link href={`/${ACTIVE_SLUG}`} className="btn btn-primary mt-8">Verla en directo</Link>
          ) : null}
        </div>
      </header>

      {status === "upcoming" && (
        <section className="section-y">
          <div className="container-x">
            <div className="chamfer border border-line bg-surface p-8 text-center sm:p-14">
              <p className="hud hud-accent">Cuenta atrás</p>
              <p className="h-display mt-4 text-[clamp(2rem,8vw,4.5rem)]">
                {startsIn === null ? "Fecha por anunciar" : startsIn > 0 ? formatAgo(startsIn) : "Empieza ya"}
              </p>
              <p className="mx-auto mt-4 max-w-md text-text-2">
                {ed?.startsAt ? `Arranca el ${fmtDate(ed.startsAt)}. Hasta ${ed.maxPlayers} jugadores.` : "Los admins todavía no han puesto fecha."}
              </p>
            </div>
          </div>
        </section>
      )}

      {copy.story && (
        <section className="section-y border-b border-line">
          <div className="container-x">
            <p className="hud hud-accent">La historia</p>
            <div className="prose-senos mt-6 text-lg">
              {copy.story.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
            </div>
          </div>
        </section>
      )}

      {sealed && (
        <section className="section-y">
          <div className="container-x">
            <div className="chamfer relative overflow-hidden border border-line bg-surface p-8 text-center sm:p-14">
              <div className="tv-noise" aria-hidden="true" />
              <p className="hud relative">Archivo sellado</p>
              <p className="h-display relative mt-4 text-2xl sm:text-4xl">Aquí todavía no hay nada que ver</p>
              <p className="relative mx-auto mt-4 max-w-md text-text-2">
                Los recuerdos de esta edición se irán abriendo poco a poco: fotos, nombres y cómo acabó todo.
              </p>
              <Link href={`/${ACTIVE_SLUG}`} className="btn relative mt-8">Mientras tanto, la edición en curso</Link>
            </div>
          </div>
        </section>
      )}

      {standings.length > 0 && (
        <section className="section-y border-b border-line">
          <div className="container-x">
            <p className="hud hud-accent">{status === "archive" ? "Cómo acabó" : "Quién juega"}</p>
            <h2 className="h-display mt-3 text-[clamp(2rem,7vw,4.5rem)]">
              {winner ? <>Ganó <span className="text-accent">{winner.name}</span></> : <>Los <span className="text-accent">{standings.length}</span></>}
            </h2>
            <ol className="mt-10 grid gap-2 sm:grid-cols-2">
              {standings.map((r, i) => {
                const dead = r.status === "eliminated";
                return (
                  <li key={r.player_id} className="flex items-center gap-4 border border-line bg-surface px-4 py-3">
                    <span className={`font-pixel w-8 flex-none text-lg ${dead ? "text-text-3" : "text-accent"}`}>{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate font-display text-sm font-extrabold uppercase ${dead ? "text-text-2" : "text-hueso"}`}>{r.name}</span>
                      {dead && r.death_message && <span className="block truncate text-sm text-text-3">{r.death_message}</span>}
                    </span>
                    <span className="hud flex-none !text-xs">{Math.round(Number(r.hours_played))} h</span>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      )}

      {ed?.id && !sealed && <Gallery editionId={ed.id} emptyText="Todavía no hay fotos de esta edición." />}
      {ed?.id && sealed && <GalleryIfAny editionId={ed.id} />}
    </main>
  );
}

/** En un archivo sellado la galería solo aparece si ya tiene algo. */
function GalleryIfAny({ editionId }: { editionId: string }) {
  const [any, setAny] = useState(false);
  useEffect(() => {
    let off = false;
    supabase()?.from("media").select("id", { count: "exact", head: true }).eq("edition_id", editionId).eq("approved", true)
      .then(({ count }) => { if (!off) setAny((count ?? 0) > 0); });
    return () => { off = true; };
  }, [editionId]);
  return any ? <Gallery editionId={editionId} /> : null;
}

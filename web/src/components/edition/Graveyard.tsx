"use client";

import Link from "next/link";
import { useState } from "react";
import { Player, formatSurvived, hash } from "@/lib/demo";
import { fmtDate, fmtTime } from "@/lib/hooks";
import { Avatar } from "../Avatar";
import { useStore } from "../store";
import { SectionTitle } from "./Head";

function mostCommon(values: string[]): string | null {
  const count = new Map<string, number>();
  values.forEach((v) => count.set(v, (count.get(v) ?? 0) + 1));
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

function Tomb({ p, start, i }: { p: Player; start: string; i: number }) {
  const [open, setOpen] = useState(false);
  const tilt = ((hash(p.name) % 9) - 4) * 1.5;
  return (
    <li className="reveal tomb" style={{ ["--d" as string]: `${i * 90}ms`, ["--tilt" as string]: `${tilt}deg` }}>
      <div className="group relative">
        <button
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={`Lápida de ${p.name}, puesto ${p.place}. ${open ? "Ocultar" : "Leer"} epitafio`}
          className="tomb-shape block w-full bg-gradient-to-b from-ceniza to-elevated px-3 pb-5 pt-9 text-center transition-transform duration-300 ease-out-expo active:scale-[.98] sm:px-4"
        >
          <span className="font-pixel text-sm font-bold text-sangre">#{p.place}</span>
          <Avatar name={p.name} uuid={p.uuid} dead className="mx-auto mt-2 block h-12 w-12 sm:h-14 sm:w-14" />
          <span className="mt-3 block truncate font-display text-sm font-extrabold uppercase text-hueso sm:text-base">{p.name}</span>
          <span className="hud mt-1 block !text-[0.6875rem]">{p.diedAt ? fmtDate(p.diedAt) : "—"}</span>
          <span className="mx-auto mt-3 block h-px w-10 bg-line-hi" aria-hidden="true" />
          <span
            className={`grid transition-[grid-template-rows,opacity] duration-500 ease-out-expo group-hover:grid-rows-[1fr] group-hover:opacity-100 ${
              open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
            }`}
          >
            <span className="overflow-hidden">
              <span className="mt-3 block text-sm italic leading-snug text-hueso">«{p.cause}»</span>
              <span className="mt-3 block font-mono text-xs leading-relaxed text-text-2">
                {p.diedAt && <>A las {fmtTime(p.diedAt)}<br />Sobrevivió {formatSurvived(start, p.diedAt)}<br /></>}
                {p.hours.toFixed(1)} h jugadas
              </span>
            </span>
          </span>
          <span className="hud mt-3 block !text-[0.625rem] group-hover:hidden" aria-hidden="true">{open ? "▲" : "Toca para leer"}</span>
        </button>
        {/* Suelo */}
        <div aria-hidden="true" className="h-2 bg-[repeating-linear-gradient(90deg,var(--ceniza)_0_8px,transparent_8px_12px)]" />
        <Link
          href={`/jugador/${encodeURIComponent(p.name)}`}
          className="hud mt-1 flex min-h-11 items-center justify-center !text-[0.6875rem] hover:text-accent"
        >
          Expediente →
        </Link>
      </div>
    </li>
  );
}

export function Graveyard() {
  const { players, editionStart } = useStore();
  const dead = players.filter((p) => !p.alive).sort((a, b) => (b.place ?? 0) - (a.place ?? 0));
  const killer = mostCommon(dead.flatMap((p) => (p.killer ? [p.killer] : [])));
  const cause = mostCommon(dead.flatMap((p) => (p.cause ? [p.cause] : [])));
  const fastest = [...dead].filter((p) => p.diedAt).sort((a, b) => a.diedAt!.localeCompare(b.diedAt!))[0];
  const stats = [
    { label: "Caídos", value: String(dead.length) },
    { label: "Causa más repetida", value: dead.length > 1 && cause ? cause : "—" },
    { label: "Criatura más letal", value: killer ? killer.charAt(0).toUpperCase() + killer.slice(1) : "—" },
    { label: "El que menos duró", value: fastest ? `${fastest.name} · ${formatSurvived(editionStart, fastest.diedAt!)}` : "—" },
  ];
  return (
    <section id="cementerio" data-section className="section-y relative overflow-hidden border-y border-line bg-surface">
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(ellipse_60%_80%_at_50%_100%,rgba(255,51,85,.1),transparent_70%)]" />
      <div className="container-x relative">
        <SectionTitle kicker="Descansen en píxeles" lead="Por orden de caída. Cada lápida guarda su epitafio: cómo, cuándo y cuánto aguantó.">
          El <span className="text-sangre">cementerio</span>
        </SectionTitle>
        {dead.length === 0 ? (
          <p className="reveal chamfer mt-10 border border-line bg-abismo p-8 text-center text-lg text-text-2">
            Ni una sola lápida. <span className="text-hueso">Disfrutadlo mientras dure.</span>
          </p>
        ) : (
          <>
            <dl className="reveal mt-10 grid grid-cols-2 gap-px bg-line lg:grid-cols-4">
              {stats.map((s) => (
                <div key={s.label} className="bg-surface p-4 sm:p-5">
                  <dt className="hud !text-[0.6875rem]">{s.label}</dt>
                  <dd className="mt-1.5 font-display text-base font-bold leading-tight text-hueso sm:text-lg">{s.value}</dd>
                </div>
              ))}
            </dl>
            <ol className="mt-12 grid grid-cols-2 items-end gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {dead.map((p, i) => <Tomb key={p.name} p={p} start={editionStart} i={i} />)}
            </ol>
          </>
        )}
      </div>
    </section>
  );
}

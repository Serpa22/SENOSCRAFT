"use client";

import Link from "next/link";
import { useState } from "react";
import { Player, formatAgo, formatSurvived } from "@/lib/demo";
import { Avatar } from "./Avatar";
import { useStore } from "./store";

const DIM: Record<string, string> = { overworld: "Overworld", nether: "Nether", end: "End" };

function Detail({ p, now, start }: { p: Player; now: number | null; start: string }) {
  const survived = p.alive
    ? now ? formatAgo(now - new Date(start).getTime()) : "—"
    : formatSurvived(start, p.diedAt!);
  return (
    <div className="chamfer relative flex gap-5 border border-line bg-surface p-5 sm:p-6 lg:flex-col lg:gap-6">
      <div className="relative w-28 flex-none sm:w-36 lg:w-full">
        <Avatar
          name={p.name}
          uuid={p.uuid}
          dead={!p.alive}
          className={`aspect-square w-full ${p.alive ? "shadow-[0_0_48px_rgba(226,59,255,.35)]" : ""}`}
        />
        {!p.alive && (
          <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden="true">
            <path d="M12 12l76 76M88 12L12 88" stroke="var(--sangre)" strokeWidth="9" />
          </svg>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className={`hud ${p.alive ? "text-vivo" : "!text-sangre"}`}>
          {p.alive ? (p.online ? `● Conectado · ${DIM[p.dimension ?? "overworld"]}` : "Con vida") : `Eliminado · #${p.place}`}
        </p>
        <h3 className="h-display mt-2 break-words text-2xl sm:text-3xl">{p.name}</h3>
        {p.title && <p className="mt-1 text-sm italic text-text-2">«{p.title}»</p>}
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 font-mono text-sm">
          <div>
            <dt className="hud !text-[0.6875rem]">Horas jugadas</dt>
            <dd className="mt-0.5 text-lg text-hueso">{p.hours.toFixed(1)} h</dd>
          </div>
          <div>
            <dt className="hud !text-[0.6875rem]">{p.alive ? "Sobrevive" : "Sobrevivió"}</dt>
            <dd className="mt-0.5 text-lg text-hueso">{survived}</dd>
          </div>
          {!p.alive && (
            <div className="col-span-2">
              <dt className="hud !text-[0.6875rem]">Causa</dt>
              <dd className="mt-0.5 font-sans text-base text-hueso">{p.cause}</dd>
            </div>
          )}
        </dl>
        <Link href={`/jugador/${encodeURIComponent(p.name)}`} className="btn mt-5 !min-h-11 w-full !text-[0.8125rem]">
          Ver expediente
        </Link>
      </div>
    </div>
  );
}

export function Los12() {
  const { players, now, total, editionStart } = useStore();
  const [sel, setSel] = useState(players[0].name);
  const current = players.find((p) => p.name === sel) ?? players[0];
  // Vivos primero; los caídos por orden de puesto
  const sorted = [...players].sort((a, b) => Number(b.alive) - Number(a.alive) || (a.place ?? 0) - (b.place ?? 0));

  return (
    <section id="los-12" data-section className="section-y relative">
      <div className="container-x">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="hud hud-accent reveal">Selecciona superviviente</p>
            <h2 className="h-display reveal mt-3 text-[clamp(2.75rem,9vw,6rem)]">
              Los <span className="text-accent">{total}</span>
            </h2>
          </div>
          <p className="reveal max-w-sm text-text-2">
            Todos empezaron con las mismas ganas. No todos siguen aquí. Toca una ficha para ver su expediente.
          </p>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-[300px_1fr] lg:gap-8">
          <div className="reveal lg:sticky lg:top-24 lg:self-start">
            <Detail p={current} now={now} start={editionStart} />
          </div>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3">
            {sorted.map((p, i) => {
              const active = p.name === sel;
              return (
                <li key={p.name} className="reveal" style={{ ["--d" as string]: `${i * 45}ms` }}>
                  <button
                    onClick={() => setSel(p.name)}
                    onMouseEnter={() => setSel(p.name)}
                    aria-pressed={active}
                    aria-label={`${p.name}: ${p.alive ? (p.online ? "vivo, conectado" : "vivo") : `eliminado, puesto ${p.place}`}`}
                    className={`group relative block w-full overflow-hidden border bg-surface text-left transition-[transform,border-color,box-shadow] duration-300 ease-out-expo active:scale-[.97] ${
                      active
                        ? p.alive
                          ? "z-10 -translate-y-1 border-accent shadow-[0_0_36px_rgba(226,59,255,.45)]"
                          : "z-10 -translate-y-1 border-sangre shadow-[0_0_30px_rgba(255,51,85,.3)]"
                        : "border-line hover:border-line-hi"
                    }`}
                  >
                    <div className="relative aspect-[4/5] overflow-hidden">
                      <Avatar
                        name={p.name}
                        uuid={p.uuid}
                        dead={!p.alive}
                        className="absolute inset-x-0 top-0 h-auto w-full scale-110 transition-transform duration-500 ease-out-expo group-hover:scale-[1.18]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/10 to-transparent" />
                      {p.alive && p.online && (
                        <span className="absolute right-2 top-2 flex items-center gap-1.5 bg-abismo/80 px-1.5 py-1">
                          <span className="dot-live" aria-hidden="true" />
                        </span>
                      )}
                      {!p.alive && (
                        <>
                          <svg viewBox="0 0 100 125" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
                            <path d="M10 14l80 97M90 14L10 111" stroke="var(--sangre)" strokeWidth="6" opacity=".9" />
                          </svg>
                          <span className="absolute left-0 top-0 bg-sangre px-2 py-0.5 font-pixel text-sm font-bold text-abismo">
                            #{p.place}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="px-2 pb-2.5 sm:px-3 sm:pb-3">
                      <p className={`truncate font-display text-[0.6875rem] font-bold uppercase sm:text-sm ${p.alive ? "" : "text-text-3 line-through decoration-sangre"}`}>
                        {p.name}
                      </p>
                      <p className={`hud mt-0.5 truncate !text-[0.625rem] sm:!text-xs ${p.alive ? (p.online ? "!text-vivo" : "") : "!text-sangre"}`}>
                        {p.alive ? (p.online ? "En línea" : "Con vida") : "Eliminado"}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

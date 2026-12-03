"use client";

import Link from "next/link";
import { useState } from "react";
import { Player, formatAgo } from "@/lib/demo";
import { Avatar } from "../Avatar";
import { Skin3D } from "../Skin3D";
import { useStore } from "../store";
import { SectionTitle } from "./Head";

type Metric = { id: string; label: string; value: (p: Player) => number; show: (v: number) => string };

const PODIUM = [
  { order: "sm:order-2", height: "sm:min-h-36", tone: "text-antorcha", border: "border-antorcha", medal: "1.º" },
  { order: "sm:order-1", height: "sm:min-h-28", tone: "text-hueso", border: "border-line-hi", medal: "2.º" },
  { order: "sm:order-3", height: "sm:min-h-24", tone: "text-accent", border: "border-accent-deep", medal: "3.º" },
];

export function Ranking() {
  const { players, now, editionStart } = useStore();
  const [tab, setTab] = useState("hours");
  const start = new Date(editionStart).getTime();
  const metrics: Metric[] = [
    { id: "hours", label: "Horas jugadas", value: (p) => p.hours, show: (v) => `${v.toFixed(1)} h` },
    {
      id: "survived", label: "Tiempo sobrevivido",
      value: (p) => (p.alive ? (now ?? start) : new Date(p.diedAt ?? editionStart).getTime()) - start,
      show: (v) => formatAgo(v),
    },
    { id: "mobs", label: "Criaturas", value: (p) => p.mobKills, show: (v) => v.toLocaleString("es-ES") },
    { id: "km", label: "Distancia", value: (p) => p.km, show: (v) => `${v.toLocaleString("es-ES")} km` },
  ];
  const m = metrics.find((x) => x.id === tab)!;
  const sorted = [...players].sort((a, b) => m.value(b) - m.value(a) || Number(b.alive) - Number(a.alive));
  const max = Math.max(1, ...sorted.map(m.value));
  const top = sorted.slice(0, 3);
  const rest = sorted.slice(3);

  return (
    <section id="ranking" data-section className="section-y">
      <div className="container-x">
        <SectionTitle kicker="Clasificación" lead="Morir no borra tus horas. Solo las deja de sumar.">
          El <span className="text-accent">ranking</span>
        </SectionTitle>

        <div role="tablist" aria-label="Qué se mide" className="no-scrollbar reveal -mx-5 mt-8 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:px-0">
          {metrics.map((x) => (
            <button
              key={x.id} role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)}
              className="hud min-h-11 flex-none border border-line px-4 transition-colors hover:border-line-hi aria-selected:border-accent aria-selected:bg-accent aria-selected:font-bold aria-selected:!text-abismo"
            >
              {x.label}
            </button>
          ))}
        </div>

        {/* Podio */}
        <ol className="mt-10 grid gap-3 sm:grid-cols-3 sm:items-end sm:gap-4">
          {top.map((p, i) => {
            const s = PODIUM[i];
            return (
              <li key={p.name} className={`reveal ${s.order}`} style={{ ["--d" as string]: `${i * 120}ms` }}>
                <Link href={`/jugador/${encodeURIComponent(p.name)}`} className="group flex items-center gap-4 sm:block">
                  <Skin3D
                    name={p.name} uuid={p.uuid} dead={!p.alive} pose={i === 0 ? "walk" : "idle"}
                    className={`h-28 w-24 flex-none sm:mx-auto sm:w-full ${i === 0 ? "sm:h-72" : "sm:h-56"}`}
                  />
                  <div className={`min-w-0 flex-1 border-t-2 bg-surface p-4 transition-colors group-hover:bg-elevated sm:text-center ${s.border} ${s.height} sm:flex sm:flex-col sm:justify-center`}>
                    <p className={`font-pixel text-sm font-bold ${s.tone}`}>{s.medal}</p>
                    <p className={`truncate font-display text-base font-extrabold uppercase ${p.alive ? "" : "text-text-3 line-through decoration-sangre"}`}>{p.name}</p>
                    <p className="font-mono text-sm text-text-2">{m.show(m.value(p))}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ol>

        {/* El resto: barras en carrera */}
        <ol start={4} className="mt-8 flex flex-col gap-1.5" key={tab}>
          {rest.map((p, i) => (
            <li key={p.name}>
              <Link
                href={`/jugador/${encodeURIComponent(p.name)}`}
                className="relative flex min-h-12 items-center gap-3 overflow-hidden border border-line bg-surface px-3 transition-colors hover:border-line-hi"
              >
                <span
                  aria-hidden="true"
                  className={`bar-fill absolute inset-y-0 left-0 ${p.alive ? "bg-accent/20" : "bg-ceniza/60"}`}
                  style={{ width: `${Math.max(2, (m.value(p) / max) * 100)}%`, ["--d" as string]: `${i * 60}ms` }}
                />
                <span className="relative w-7 flex-none font-pixel text-sm text-text-3">{i + 4}</span>
                <Avatar name={p.name} uuid={p.uuid} dead={!p.alive} className="relative h-7 w-7 flex-none" />
                <span className={`relative min-w-0 flex-1 truncate font-display text-sm font-bold uppercase ${p.alive ? "" : "text-text-3 line-through decoration-sangre"}`}>
                  {p.name}
                </span>
                <span className="relative flex-none font-mono text-sm text-hueso">{m.show(m.value(p))}</span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

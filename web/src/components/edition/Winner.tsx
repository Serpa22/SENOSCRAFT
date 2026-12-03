"use client";

import Link from "next/link";
import { useMemo } from "react";
import { hash } from "@/lib/demo";
import { editionDay } from "@/lib/hooks";
import { Skin3D } from "../Skin3D";
import { useStore } from "../store";

/** Modo final: solo aparece cuando hay ganador (automático al quedar uno vivo, o proclamado por un admin). */
export function Winner() {
  const { winner, players, total, now, editionStart, advancements } = useStore();
  const confetti = useMemo(() => Array.from({ length: 36 }, (_, i) => {
    const h = hash(`c${i}`);
    return { left: h % 100, x: (h >>> 7) % 120 - 60, t: 4 + ((h >>> 3) % 40) / 10, w: -((h >>> 11) % 60) / 10, gold: i % 3 === 0 };
  }), []);
  if (!winner) return null;
  const hours = players.reduce((s, p) => s + p.hours, 0);
  const summary = [
    [String(now ? editionDay(now, editionStart) : "—"), "días"],
    [hours.toFixed(0), "horas entre todos"],
    [String(total - 1), "caídos"],
    [String(advancements), "logros"],
  ];
  return (
    <section id="ultimo-en-pie" data-section className="relative isolate overflow-hidden border-b border-antorcha/40 bg-abismo">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_70%_at_50%_35%,rgba(255,181,71,.22),transparent_70%),radial-gradient(ellipse_80%_50%_at_50%_100%,rgba(226,59,255,.25),transparent_70%)]" />
      <div aria-hidden="true" className="confetti pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        {confetti.map((c, i) => (
          <i key={i} className={c.gold ? "bg-antorcha" : "bg-accent"} style={{ left: `${c.left}%`, ["--x" as string]: `${c.x}px`, ["--t" as string]: `${c.t}s`, ["--w" as string]: `${c.w}s` }} />
        ))}
      </div>
      <div className="container-x section-y grid items-center gap-8 lg:grid-cols-2">
        <Skin3D name={winner.name} uuid={winner.uuid} pose="wave" className="mx-auto h-80 w-full max-w-sm sm:h-[28rem]" />
        <div className="text-center lg:text-left">
          <p className="hud text-antorcha">Último en pie · Fin de la edición</p>
          <h2 className="h-display mt-4 break-words text-[clamp(2.5rem,10vw,6rem)] text-antorcha">{winner.name}</h2>
          <p className="mt-4 text-xl text-hueso">Entraron {total}. Solo uno salió andando.</p>
          <dl className="mt-8 grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
            {summary.map(([n, label]) => (
              <div key={label} className="bg-surface p-4">
                <dd className="h-display text-3xl text-hueso">{n}</dd>
                <dt className="hud mt-1 !text-[0.6875rem]">{label}</dt>
              </div>
            ))}
          </dl>
          <Link href={`/jugador/${encodeURIComponent(winner.name)}`} className="btn btn-primary mt-8" data-magnetic>
            Expediente del campeón
          </Link>
        </div>
      </div>
    </section>
  );
}

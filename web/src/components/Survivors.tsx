"use client";

import { useEffect, useRef, useState } from "react";
import { formatAgo } from "@/lib/demo";
import { useStore } from "./store";

// Fragmentos de cristal: polígonos que cubren el dígito
const SHARDS = [
  "0 0, 45% 0, 30% 35%", "45% 0, 100% 0, 70% 30%, 30% 35%", "100% 0, 100% 45%, 70% 30%",
  "0 0, 30% 35%, 0 55%", "30% 35%, 70% 30%, 55% 65%", "70% 30%, 100% 45%, 100% 100%, 55% 65%",
  "0 55%, 30% 35%, 55% 65%, 25% 100%, 0 100%", "55% 65%, 100% 100%, 25% 100%",
];

function ShatterNumber({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const [broken, setBroken] = useState<number | null>(null);
  const prev = useRef(value);

  useEffect(() => {
    if (value === prev.current) return;
    setBroken(prev.current);
    setShown(value);
    prev.current = value;
    const t = setTimeout(() => setBroken(null), 950);
    return () => clearTimeout(t);
  }, [value]);

  return (
    <span className="relative inline-block tabular-nums text-accent [text-shadow:0_0_60px_rgba(226,59,255,.55)]">
      <span key={shown} className={broken !== null ? "count-in inline-block" : "inline-block"}>{shown}</span>
      {broken !== null && (
        <span aria-hidden="true" className="absolute inset-0 motion-reduce:hidden">
          {SHARDS.map((poly, i) => (
            <span
              key={i}
              className="shard absolute inset-0 text-hueso"
              style={{
                clipPath: `polygon(${poly})`,
                ["--tx" as string]: `${(i % 3 - 1) * 90 + (i * 37) % 40 - 20}px`,
                ["--ty" as string]: `${80 + ((i * 53) % 140)}px`,
                ["--rot" as string]: `${(i % 2 ? 1 : -1) * (20 + ((i * 29) % 50))}deg`,
              }}
            >
              {broken}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

export function Survivors() {
  const { alive, total, lastDeathAt, now, simulateElimination, winner, mode } = useStore();
  return (
    <section id="supervivientes" className="section-y relative overflow-hidden border-y border-line bg-surface">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_60%_70%_at_50%_50%,rgba(139,43,226,.22),transparent_70%)]"
      />
      <div className="container-x relative text-center">
        <p className="hud hud-accent reveal">Marcador de supervivientes</p>
        <h2 className="h-display reveal mt-6 text-[clamp(1.5rem,5vw,3rem)] text-text-2" aria-live="polite">
          <span className="block">Quedan</span>
          <span className="my-1 block text-[clamp(8rem,34vw,22rem)] leading-[0.85] text-hueso">
            <ShatterNumber value={alive} />
          </span>
          <span className="block">
            de <span className="text-hueso">{total}</span>
          </span>
        </h2>
        {/* Barra de vidas */}
        <div className="reveal mx-auto mt-10 flex max-w-md justify-center gap-1.5" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={`h-3 flex-1 transition-colors duration-700 ${
                i < alive ? "bg-accent shadow-[0_0_12px_rgba(226,59,255,.6)]" : "bg-ceniza"
              }`}
            />
          ))}
        </div>
        <p className="reveal mt-8 font-mono text-base text-text-2 sm:text-lg">
          {winner ? (
            <>Solo queda <span className="text-antorcha">{winner.name}</span>. Se acabó.</>
          ) : (
            lastDeathAt === null ? (
            <>Nadie ha caído todavía. <span className="text-hueso">Todavía.</span></>
          ) : (
            <>
              Última muerte hace{" "}
              <span className="text-hueso">{now ? formatAgo(now - lastDeathAt) : "—"}</span>
            </>
          )
          )}
        </p>
        {mode === "demo" && (
        <div className="reveal mt-8 flex flex-col items-center gap-2">
          <button className="btn" onClick={simulateElimination} disabled={alive <= 1} data-magnetic>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M2 2l10 10M12 2L2 12" stroke="var(--sangre)" strokeWidth="2.4" />
            </svg>
            Simular una eliminación
          </button>
          <p className="text-sm text-text-3">Botón solo de demostración: nadie muere de verdad (todavía).</p>
        </div>
        )}
      </div>
    </section>
  );
}

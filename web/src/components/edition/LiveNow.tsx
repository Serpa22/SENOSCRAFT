"use client";

import Link from "next/link";
import { formatAgo } from "@/lib/demo";
import { Avatar } from "../Avatar";
import { useStore } from "../store";
import { SectionTitle } from "./Head";

const DIM: Record<string, { label: string; color: string }> = {
  overworld: { label: "Overworld", color: "text-vivo" },
  nether: { label: "Nether", color: "text-sangre" },
  end: { label: "End", color: "text-accent" },
};

export function LiveNow() {
  const { players, now, serverLinked } = useStore();
  const on = serverLinked ? players.filter((p) => p.online) : [];
  return (
    <section id="en-directo" data-section className="section-y !pb-12">
      <div className="container-x">
        <SectionTitle kicker="Ahora mismo" lead="Quién está dentro y en qué dimensión. Dónde exactamente, no: esto no es un radar.">
          En <span className="text-accent">directo</span>
        </SectionTitle>
        {!serverLinked ? (
          <p className="reveal chamfer mt-8 border border-antorcha/40 bg-surface p-6 text-text-2">
            <strong className="text-antorcha">Sin señal del servidor.</strong> No sabemos quién está dentro ahora mismo. En cuanto
            vuelva el contacto, esto se pone al día solo.
          </p>
        ) : on.length === 0 ? (
          <p className="reveal chamfer mt-8 border border-line bg-surface p-6 text-text-2">
            Nadie conectado. El mundo está en silencio… <span className="text-hueso">de momento.</span>
          </p>
        ) : (
          <ul className="mt-8 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {on.map((p, i) => {
              const d = DIM[p.dimension ?? "overworld"] ?? DIM.overworld;
              return (
                <li key={p.name} className="reveal" style={{ ["--d" as string]: `${i * 50}ms` }}>
                  <Link
                    href={`/jugador/${encodeURIComponent(p.name)}`}
                    className="flex min-h-16 items-center gap-3 border border-line bg-surface p-3 transition-colors hover:border-accent"
                  >
                    <Avatar name={p.name} uuid={p.uuid} className="h-10 w-10 flex-none" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-sm font-bold uppercase">{p.name}</span>
                      <span className={`hud !text-xs ${d.color}`}>{d.label}</span>
                    </span>
                    {p.sessionStart && now && (
                      <span className="flex-none font-mono text-xs text-text-2">
                        {formatAgo(now - new Date(p.sessionStart).getTime())}
                      </span>
                    )}
                    <span className="dot-live" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import { editionDay } from "@/lib/hooks";
import { LivePill } from "../Hero";
import { useStore } from "../store";

const SECTIONS = [
  ["en-directo", "En directo"], ["los-12", "Los 12"], ["cementerio", "Cementerio"], ["mapa", "Mapa"], ["ranking", "Ranking"],
  ["misiones", "Misiones"], ["cronica", "Crónica"], ["galeria", "Galería"], ["reglas", "Reglas"],
] as const;

export function EditionHead() {
  const { now, editionStart, winner } = useStore();
  return (
    <header className="relative overflow-hidden border-b border-line pt-16">
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_70%_90%_at_80%_0%,rgba(139,43,226,.35),transparent_70%)]" />
      <div className="container-x relative py-12 sm:py-16">
        <p className="hud hud-accent">
          Edición III · Muerte permanente{now ? ` · Día ${editionDay(now, editionStart)}` : ""}
        </p>
        <h1 className="h-display mt-4 text-[clamp(2.25rem,9vw,6rem)]">
          Senosdeath <span className="text-accent">III</span>
        </h1>
        <p className="mt-4 max-w-xl text-lg text-text-2">
          {winner ? "Se acabó. Solo uno ha llegado hasta el final." : "Una vida por cabeza. Aquí se ve quién sigue en pie, quién ha caído y cómo."}
        </p>
        <div className="mt-6"><LivePill /></div>
      </div>
    </header>
  );
}

/** Navegación fija por secciones; marca la que se está leyendo. */
export function SectionNav() {
  const { winner } = useStore();
  const [active, setActive] = useState<string>("en-directo");
  const items = winner ? ([["ultimo-en-pie", "Último en pie"], ...SECTIONS] as const) : SECTIONS;

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); }),
      { rootMargin: "-30% 0px -60% 0px" },
    );
    document.querySelectorAll("[data-section]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [winner]);

  useEffect(() => {
    document.querySelector(`[data-nav="${active}"]`)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [active]);

  return (
    <nav aria-label="Secciones de la edición" className="sticky top-16 z-40 border-b border-line bg-abismo/90 backdrop-blur-md">
      <ul className="no-scrollbar container-x flex gap-1 overflow-x-auto">
        {items.map(([id, label]) => (
          <li key={id} className="flex-none">
            <a
              href={`#${id}`} data-nav={id} aria-current={active === id ? "true" : undefined}
              className="hud flex min-h-12 items-center border-b-2 border-transparent px-3 transition-colors hover:text-hueso aria-[current=true]:border-accent aria-[current=true]:text-accent"
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function SectionTitle({ kicker, children, lead }: { kicker: string; children: React.ReactNode; lead?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="hud hud-accent reveal">{kicker}</p>
        <h2 className="h-display reveal mt-3 text-[clamp(2rem,7vw,4.5rem)]">{children}</h2>
      </div>
      {lead && <p className="reveal max-w-sm text-text-2">{lead}</p>}
    </div>
  );
}

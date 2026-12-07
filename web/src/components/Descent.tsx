"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const Descent3D = dynamic(() => import("./Descent3D"), { ssr: false });

const STEPS = [
  { depth: "Superficie · Y 64", title: <>Doce <span className="text-accent">entran</span></>, text: "El 1 de diciembre, doce amigos pisaron el mismo mundo. Mismo día, mismas manos vacías, doce antorchas encendidas." },
  { depth: "Cuevas · Y 12", title: <>Una sola <span className="text-accent">vida</span></>, text: "Aquí nadie reaparece en su cama. Quien cae, queda fuera, y lo que llevaba encima se queda donde cayó." },
  { depth: "Profundidades · Y −30", title: <>El mundo no <span className="text-accent">perdona</span></>, text: "Lava, una caída tonta, una flecha de más. Cada muerte queda escrita con su causa, su hora y su puesto." },
  { depth: "El abismo · Y −64", title: <>Uno <span className="text-accent">queda</span></>, text: "El último en pie se lo lleva todo. Los demás tienen sitio reservado en el cementerio." },
];
/** A partir de qué punto del recorrido manda cada parada. */
const CUTS = [0.2, 0.5, 0.8];

/**
 * «El descenso»: la sección se queda fija y el scroll baja la cámara por un testigo del mundo, de la superficie al abismo.
 * Sin 3D (movimiento reducido, equipo modesto o sin WebGL) se queda en una lista normal con el mismo texto.
 */
export function Descent() {
  const wrap = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const [pinned, setPinned] = useState(false);
  const [near, setNear] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const weak = (nav.hardwareConcurrency ?? 4) < 4 || (nav.deviceMemory ?? 4) < 3 || nav.connection?.saveData;
    let webgl = false;
    try { webgl = !!document.createElement("canvas").getContext("webgl2"); } catch { /* sin WebGL */ }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || weak || !webgl) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- depende de lo que puede el dispositivo
    setPinned(true);
  }, []);

  useEffect(() => {
    if (!pinned) return;
    gsap.registerPlugin(ScrollTrigger);
    const st = ScrollTrigger.create({
      trigger: wrap.current, start: "top top", end: "+=320%", pin: true, anticipatePin: 1, invalidateOnRefresh: true,
      onUpdate: (self) => {
        progress.current = self.progress;
        if (bar.current) bar.current.style.transform = `scaleY(${self.progress})`;
        setStep(CUTS.filter((c) => self.progress >= c).length);
      },
    });
    // El 3D solo se monta y solo gasta cuando la sección anda cerca
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "60% 0px" });
    io.observe(wrap.current!);
    return () => { st.kill(); io.disconnect(); };
  }, [pinned]);

  if (!pinned) {
    return (
      <section id="descenso" aria-labelledby="descenso-t" className="section-y border-y border-line bg-surface">
        <div className="container-x">
          <p className="hud hud-accent">Cómo se juega</p>
          <h2 id="descenso-t" className="h-display mt-3 text-[clamp(2rem,7vw,4.5rem)]">El <span className="text-accent">descenso</span></h2>
          <ol className="mt-10 grid gap-4 sm:grid-cols-2">
            {STEPS.map((s, i) => (
              <li key={i} className="reveal chamfer border border-line bg-abismo p-6" style={{ ["--d" as string]: `${i * 70}ms` }}>
                <p className="hud !text-xs">{s.depth}</p>
                <h3 className="h-display mt-3 text-2xl sm:text-3xl">{s.title}</h3>
                <p className="mt-3 text-text-2">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  return (
    <section id="descenso" aria-labelledby="descenso-t" className="relative border-y border-line">
      <div ref={wrap} className="relative h-[100svh] overflow-hidden bg-abismo">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_60%_70%_at_70%_40%,rgba(139,43,226,.22),transparent_70%)]" />
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[58%] lg:inset-y-0 lg:left-[38%] lg:h-auto">
          {near && <Descent3D progress={progress} active={near} />}
        </div>
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-abismo via-abismo/90 to-transparent lg:inset-y-0 lg:left-0 lg:h-auto lg:w-[62%] lg:bg-gradient-to-r" />

        <div className="container-x relative flex h-full flex-col justify-end pb-10 pt-24 lg:justify-center lg:pb-0 lg:pt-16">
          <p className="hud hud-accent">Cómo se juega</p>
          <h2 id="descenso-t" className="sr-only">El descenso</h2>
          <ol className="relative mt-4 h-[15.5rem] max-w-xl [perspective:900px] sm:h-[17rem] lg:h-[20rem]">
            {STEPS.map((s, i) => {
              const state = i === step ? "on" : i < step ? "past" : "next";
              return (
                <li
                  key={i} aria-hidden={state !== "on"} data-state={state}
                  className="absolute inset-0 origin-left transition-[opacity,transform] duration-700 ease-[cubic-bezier(.16,1,.3,1)] data-[state=next]:pointer-events-none data-[state=past]:pointer-events-none data-[state=next]:translate-y-10 data-[state=past]:-translate-y-10 data-[state=next]:opacity-0 data-[state=past]:opacity-0 data-[state=next]:[transform:translateY(2.5rem)_rotateX(-38deg)] data-[state=past]:[transform:translateY(-2.5rem)_rotateX(38deg)]"
                >
                  <p className="hud !text-xs text-hueso">{String(i + 1).padStart(2, "0")} / 04 · {s.depth}</p>
                  <h3 className="h-display mt-3 text-[clamp(2.25rem,9vw,5.25rem)]">{s.title}</h3>
                  <p className="mt-4 max-w-md text-lg text-text-2">{s.text}</p>
                  {i === 3 && (
                    <Link href="/senosdeath-iii#cementerio" tabIndex={state === "on" ? 0 : -1} className="btn btn-primary mt-6" data-magnetic>Visitar el cementerio</Link>
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        {/* Sonda de profundidad */}
        <div aria-hidden="true" className="absolute bottom-10 right-4 top-24 hidden w-px bg-line-hi sm:block lg:right-10">
          <div ref={bar} className="h-full w-px origin-top scale-y-0 bg-accent shadow-[0_0_12px_var(--accent)]" />
          {STEPS.map((s, i) => (
            <span key={i} className={`hud absolute right-3 -translate-y-1/2 whitespace-nowrap !text-[0.6875rem] transition-colors ${i === step ? "text-accent" : ""}`} style={{ top: `${[4, 36, 66, 96][i]}%` }}>
              {s.depth.split(" · ")[1]}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

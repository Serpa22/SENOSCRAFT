"use client";

import { editionDay } from "@/lib/hooks";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useStore } from "./store";

const Hero3D = dynamic(() => import("./Hero3D"), { ssr: false });

export function LivePill() {
  const { online, alive, total, serverLinked } = useStore();
  return (
    <p
      className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap border border-line-hi bg-surface/80 px-3 font-pixel text-[0.75rem] uppercase tracking-[0.06em] backdrop-blur sm:gap-3 sm:px-4 sm:text-sm sm:tracking-[0.12em]"
      aria-live="polite"
    >
      {serverLinked ? (
        <>
          <span className="dot-live" aria-hidden="true" />
          <span className="text-vivo">En línea</span>
          <span className="text-text-3" aria-hidden="true">·</span>
          <span>{online} conectados</span>
        </>
      ) : (
        <span className="text-antorcha">Sin señal del servidor</span>
      )}
      <span className="text-text-3" aria-hidden="true">·</span>
      <span>
        <span className="text-accent">{alive}/{total}</span> con vida
      </span>
    </p>
  );
}

export function Hero() {
  const title = useRef<HTMLHeadingElement>(null);
  const [with3D, setWith3D] = useState(false);
  const { now, editionStart } = useStore();

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // El 3D entra en diferido y solo en dispositivos capaces: no cuenta para el LCP.
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const weak = (nav.hardwareConcurrency ?? 4) < 4 || (nav.deviceMemory ?? 4) < 3 || nav.connection?.saveData;
    let idle = 0;
    if (!reduce && !weak) idle = window.setTimeout(() => setWith3D(true), 600);

    if (reduce) return () => clearTimeout(idle);
    gsap.registerPlugin(SplitText, ScrollTrigger);
    // Al bajar, el logo se inclina y se hunde, y el texto se va hacia el fondo: la portada «se cierra» en 3D.
    const out = gsap.timeline({ scrollTrigger: { trigger: "#top", start: "top top", end: "bottom top", scrub: 0.5 } })
      .to("[data-hero-logo]", { rotateX: 38, rotateZ: -6, y: 120, scale: 0.72, transformPerspective: 900, ease: "none" }, 0)
      .to("[data-hero-copy]", { rotateX: -22, y: -60, z: -260, opacity: 0.15, transformPerspective: 900, transformOrigin: "50% 0%", ease: "none" }, 0);
    const introPending = !document.documentElement.classList.contains("intro-seen");
    const split = SplitText.create(title.current!, { type: "words,chars", charsClass: "inline-block", wordsClass: "inline-block whitespace-nowrap" });
    const tl = gsap.timeline({ delay: introPending ? 3.5 : 0.15 });
    tl.from(split.chars, {
      yPercent: 110, rotateX: -80, opacity: 0, duration: 0.9, ease: "expo.out", stagger: 0.035,
    }).from("[data-hero-fade]", { y: 18, opacity: 0, duration: 0.8, ease: "expo.out", stagger: 0.08 }, "-=0.55");
    return () => { clearTimeout(idle); tl.kill(); out.scrollTrigger?.kill(); out.kill(); split.revert(); };
  }, []);

  return (
    <section id="top" className="relative isolate flex min-h-[100svh] flex-col overflow-hidden pt-16">
      {/* Fondo fijo: se ve al instante, el 3D entra después */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_70%_55%_at_50%_38%,rgba(139,43,226,.38),transparent_70%),radial-gradient(ellipse_90%_40%_at_50%_100%,rgba(226,59,255,.16),transparent_70%)] lg:bg-[radial-gradient(ellipse_45%_60%_at_72%_45%,rgba(139,43,226,.4),transparent_70%),radial-gradient(ellipse_90%_40%_at_50%_100%,rgba(226,59,255,.14),transparent_70%)]"
      />
      <div className="absolute inset-x-0 top-0 -z-10 h-[50svh] [mask-image:linear-gradient(to_bottom,black_62%,transparent_96%)] lg:inset-y-0 lg:left-[42%] lg:h-auto lg:[mask-image:none]">
        {with3D && <Hero3D />}
      </div>

      <div className="container-x grid flex-1 items-center gap-6 pb-20 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
        <div data-hero-copy className="order-2 lg:order-1">
          <p data-hero-fade className="hud hud-accent mb-4">Edición III · Muerte permanente{now ? ` · Día ${editionDay(now, editionStart)}` : ""}</p>
          <h1
            ref={title}
            className="h-display glitch text-[clamp(1.9rem,9.8vw,4.25rem)] [perspective:600px] lg:text-[clamp(2.75rem,4.5vw,4.75rem)]"
          >
            Senosdeath <span className="block text-accent">III</span>
          </h1>
          <p data-hero-fade className="mt-5 max-w-[34ch] text-lg leading-relaxed text-text-2 sm:text-xl">
            Doce entran. <strong className="font-semibold text-hueso">Uno queda.</strong> Una vida por cabeza, cero
            segundas oportunidades y un grupo de amigos que ya no se fía de nadie.
          </p>
          <div data-hero-fade className="mt-7">
            <LivePill />
          </div>
          <div data-hero-fade className="mt-7 flex flex-wrap gap-3">
            <a href="#supervivientes" className="btn btn-primary" data-magnetic>
              Ver en directo
            </a>
            <a href="#los-12" className="btn" data-magnetic>
              Conoce a los 12
            </a>
          </div>
        </div>

        <div data-hero-logo className="order-1 flex justify-center lg:order-2">
          <Image
            src="/brand/senosdeath-iii.webp"
            alt="Logo de SENOSDEATH III: una calavera de piedra envuelta en fuego violeta"
            width={1135}
            height={1187}
            priority
            sizes="(min-width: 1024px) 520px, 78vw"
            className="float-slow h-auto w-[min(66vw,300px)] drop-shadow-[0_0_60px_rgba(226,59,255,.45)] sm:w-[400px] lg:w-[min(40vw,520px)]"
          />
        </div>
      </div>

      <a
        href="#supervivientes"
        className="hud absolute bottom-5 left-1/2 flex min-h-11 -translate-x-1/2 items-center gap-2 text-text-2 hover:text-accent"
      >
        Baja si te atreves
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M6 1v9M2 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </a>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-abismo to-transparent" />
    </section>
  );
}

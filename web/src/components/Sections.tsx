"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { formatSurvived } from "@/lib/demo";
import { Avatar } from "./Avatar";
import { TiltIn } from "./TiltIn";
import { useStore } from "./store";

/* ───────── Cifras clave ───────── */
function CountUp({ to, decimals = 0 }: { to: number; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [v, setV] = useState(to);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current!;
    const o = { n: 0 };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza con el reloj/DOM del cliente
    setV(0);
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      gsap.to(o, { n: to, duration: 1.8, ease: "expo.out", onUpdate: () => setV(o.n) });
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [to]);
  return <span ref={ref} className="tabular-nums">{v.toLocaleString("es-ES", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</span>;
}

export function Stats() {
  const { players, alive, total, advancements, editionStart, now, mode } = useStore();
  const hours = players.reduce((s, p) => s + p.hours, 0);
  const days = now ? Math.max(1, Math.floor((now - new Date(editionStart).getTime()) / 86_400_000) + 1) : 3;
  const demo = mode === "demo";
  const items = [
    { n: days, label: "Días de edición", note: "Desde el 1 de diciembre de 2026" },
    { n: hours, d: 1, label: "Horas jugadas", note: "Entre todos. Alguno debería dormir." },
    { n: total - alive, label: "Eliminados", note: demo ? "Y la lava ya lleva uno." : total === alive ? "De momento, nadie. De momento." : "No hay vuelta atrás." },
    { n: advancements, label: "Logros conseguidos", note: demo ? "El más repetido: sobrevivir a la primera noche." : "Entre todos los supervivientes." },
  ];
  return (
    <section id="cifras" className="section-y border-y border-line bg-surface">
      <div className="container-x">
        <p className="hud hud-accent reveal">La edición en cifras</p>
        <TiltIn className="mt-8"><div className="grid grid-cols-2 gap-px bg-line lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          {items.map((it, i) => (
            <div key={it.label} className="bg-surface p-5 sm:p-8" style={{ ["--d" as string]: `${i * 70}ms` }}>
              <p className={`h-display ${i === 0 ? "text-accent" : ""} text-[clamp(2.5rem,9vw,5rem)]`}>
                <CountUp to={it.n} decimals={it.d} />
              </p>
              <p className="hud mt-3 !text-hueso">{it.label}</p>
              <p className="mt-2 text-sm text-text-2">{it.note}</p>
            </div>
          ))}
        </div></TiltIn>
      </div>
    </section>
  );
}

/* ───────── Selector de ediciones (scroll horizontal fijado) ───────── */
const ERAS = [
  { era: "i", n: "I", name: "Senoscraft I", tag: "Donde empezó todo", sealed: true },
  { era: "ii", n: "II", name: "Senoscraft II", tag: "La secuela que nadie pidió y todos jugaron", sealed: true },
  { era: "iii", n: "III", name: "Senosdeath III", tag: "Doce entran. Uno queda.", sealed: false },
] as const;

function Lock() {
  return (
    <svg width="56" height="56" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true" fill="currentColor">
      <path d="M5 2h6v1h1v4h1v7H3V7h1V3h1V2zm1 2v3h4V4H6zm1 5v3h2V9H7z" fillRule="evenodd" />
    </svg>
  );
}

export function Editions() {
  const wrap = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const { alive, total } = useStore();

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const t = track.current!;
      const dist = () => t.scrollWidth - window.innerWidth;
      gsap.to(t, {
        x: () => -dist(),
        ease: "none",
        scrollTrigger: {
          trigger: wrap.current,
          start: "top top",
          end: () => `+=${dist()}`,
          pin: true,
          scrub: 0.6,
          invalidateOnRefresh: true,
          anticipatePin: 1,
        },
      });
    });
    return () => mm.revert();
  }, []);

  return (
    <section id="ediciones" aria-labelledby="ed-title" className="relative overflow-hidden">
      <div ref={wrap} className="flex min-h-[100svh] flex-col justify-center overflow-x-clip py-20 motion-reduce:min-h-0">
        <div className="container-x mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="hud hud-accent">Universo SENOS</p>
            <h2 id="ed-title" className="h-display mt-3 text-[clamp(2.25rem,7vw,4.5rem)]">Tres eras</h2>
          </div>
          <p className="hud text-right">Desliza →</p>
        </div>
        <div
          ref={track}
          className="flex w-max gap-4 px-[clamp(20px,4vw,40px)] will-change-transform motion-reduce:w-auto motion-reduce:snap-x motion-reduce:overflow-x-auto sm:gap-6"
        >
          {ERAS.map((e) => (
            <article
              key={e.era}
              data-era={e.era}
              className="chamfer relative flex h-[62svh] min-h-[420px] w-[84vw] max-w-[720px] flex-none snap-center flex-col justify-between overflow-hidden border border-line p-6 sm:p-10"
              style={{ background: "var(--era-bg)" }}
            >
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{ background: "radial-gradient(ellipse 70% 60% at 70% 30%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 70%)" }}
              />
              {e.sealed ? (
                <>
                  <div className="tv-noise" aria-hidden="true" />
                  <div className="scanlines" aria-hidden="true" />
                </>
              ) : (
                <Image
                  src="/brand/senosdeath-iii-600.webp"
                  alt=""
                  width={600}
                  height={627}
                  className="float-slow absolute right-3 top-4 h-auto w-[54%] max-w-[340px] drop-shadow-[0_0_50px_rgba(226,59,255,.5)] sm:right-6"
                />
              )}
              <div className="relative flex items-start justify-between">
                <span className="h-display text-[clamp(4rem,14vw,8rem)] leading-none text-accent opacity-90">{e.n}</span>
                {e.sealed && <span className="text-accent opacity-80"><Lock /></span>}
              </div>
              <div className="relative">
                <p className="hud hud-accent flex items-center gap-2">
                  {e.sealed ? "Archivo en reconstrucción" : (<><span className="dot-live" aria-hidden="true" /> Edición activa · {alive}/{total} con vida</>)}
                </p>
                <h3 className="h-display mt-2 text-[clamp(1.6rem,6vw,3.25rem)]">{e.name}</h3>
                <p className="mt-2 max-w-[36ch] text-text-2">{e.tag}</p>
                {e.sealed ? (
                  <Link href={`/senoscraft-${e.era}`} className="btn mt-5">Abrir el archivo</Link>
                ) : (
                  <Link href="/senosdeath-iii" className="btn btn-primary mt-5" data-magnetic>Entrar en la edición</Link>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────── Aviso de eliminación a pantalla completa ───────── */
export function EliminationOverlay() {
  const { elimination: p, dismissElimination, editionStart } = useStore();
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!p) return;
    btn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dismissElimination();
    window.addEventListener("keydown", onKey);
    const t = setTimeout(dismissElimination, 9000);
    return () => { window.removeEventListener("keydown", onKey); clearTimeout(t); };
  }, [p, dismissElimination]);

  if (!p) return null;
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="elim-title" className="fixed inset-0 z-[80] flex items-center justify-center p-5">
      <div className="vignette-death absolute inset-0" onClick={dismissElimination} aria-hidden="true" />
      <div className="feed-in chamfer relative w-full max-w-md border border-sangre bg-abismo p-6 text-center shadow-[0_0_80px_rgba(255,51,85,.4)] sm:p-8">
        <p className="hud !text-sangre">Baja confirmada</p>
        <div className="relative mx-auto mt-5 w-36 sm:w-44">
          <Avatar name={p.name} uuid={p.uuid} className="gray-out aspect-square w-full" />
          <span className="stamp absolute -right-6 bottom-3 border-4 border-sangre bg-abismo/80 px-2 py-0.5 font-display text-2xl font-extrabold text-sangre">
            #{p.place}
          </span>
        </div>
        <h2 id="elim-title" className="h-display mt-6 text-3xl sm:text-4xl">
          <span className="block text-sangre">Eliminado</span>
          <span className="mt-1 block break-words text-xl sm:text-2xl">{p.name}</span>
        </h2>
        <p className="mt-4 text-lg text-hueso">{p.cause}.</p>
        <p className="mt-1 font-mono text-sm text-text-2">
          Sobrevivió {formatSurvived(editionStart, p.diedAt!)} · {p.hours.toFixed(1)} h jugadas
        </p>
        <button ref={btn} onClick={dismissElimination} className="btn mt-6 w-full">Presentar respetos</button>
      </div>
    </div>
  );
}

/* ───────── Llamada final + pie ───────── */
export function Outro() {
  return (
    <section className="section-y relative overflow-hidden">
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_20%_100%,rgba(139,43,226,.3),transparent_70%)]" />
      <div className="container-x relative grid items-end gap-8 lg:grid-cols-[1.4fr_1fr]">
        <h2 className="h-display reveal text-[clamp(2.25rem,8vw,5.5rem)]">
          Esto no ha hecho <br className="hidden sm:block" />
          más que <span className="text-accent">empezar</span>
        </h2>
        <div className="reveal">
          <p className="text-lg text-text-2">
            Mapa del mundo día a día, cementerio, ranking y misiones. Todo en directo, sin que nadie toque nada.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/senosdeath-iii" className="btn btn-primary" data-magnetic>Ver en directo</Link>
            <Link href="/servidor" className="btn" data-magnetic>Sobre el servidor</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="container-x py-12">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <Image src="/brand/senosdeath-iii-600.webp" alt="" width={48} height={50} className="h-12 w-auto" />
            <div>
              <p className="font-display text-xl font-extrabold">SENOS</p>
              <p className="text-sm text-text-2">Servidor privado de Minecraft entre amigos.</p>
            </div>
          </div>
          <p className="hud">Java 26.3 · Vanilla · Whitelist</p>
        </div>
        <nav aria-label="Pie" className="mt-8 flex flex-wrap gap-x-6 gap-y-1 text-sm text-text-2">
          {[
            ["/senosdeath-iii", "SENOSDEATH III"], ["/servidor", "Sobre el servidor"], ["/legal/aviso-legal", "Aviso legal"],
            ["/legal/privacidad", "Privacidad"], ["/legal/cookies", "Cookies"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="inline-flex min-h-11 items-center underline-offset-4 hover:text-accent hover:underline">
              {label}
            </Link>
          ))}
        </nav>
        <p className="mt-8 border border-line-hi px-4 py-3 text-center font-mono text-xs leading-relaxed text-hueso sm:text-sm">
          NO ES UN PRODUCTO OFICIAL DE MINECRAFT. NO ESTÁ APROBADO NI ASOCIADO CON MOJANG O MICROSOFT.
        </p>
        <p className="mt-6 text-center text-sm text-text-3">© 2026 SENOS · Hecho entre amigos, con cariño y con miedo a morir.</p>
      </div>
    </footer>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import "@fontsource/anton";
import "@fontsource/silkscreen";
import "@fontsource-variable/big-shoulders";

export const metadata: Metadata = {
  title: "Direcciones visuales",
  robots: { index: false },
};

type Dir = {
  id: string;
  name: string;
  claim: string;
  recommended?: boolean;
  why: string;
  risk: string;
  bg: string;
  fg: string;
  accent: string;
  swatches: { hex: string; name: string }[];
  display: string;
  displayName: string;
  hud: string;
  hudName: string;
  logoFilter?: string;
};

const DIRS: Dir[] = [
  {
    id: "A",
    name: "Fuego violeta",
    claim: "Tráiler de lanzamiento. La web arde del mismo color que el logo.",
    recommended: true,
    why: "Sale directamente del logo: nada compite con él y todo parece la misma pieza. El rojo se reserva solo para la muerte (la X, el aviso de eliminación), así que cuando aparece, duele.",
    risk: "Es la más intensa: hay que dosificar el brillo para que no canse.",
    bg: "#07060B", fg: "#EDE6DA", accent: "#E23BFF",
    swatches: [
      { hex: "#07060B", name: "Abismo" }, { hex: "#8B2BE2", name: "Violeta" }, { hex: "#E23BFF", name: "Fuego" },
      { hex: "#EDE6DA", name: "Hueso" }, { hex: "#FF3355", name: "Sangre" }, { hex: "#FFB547", name: "Antorcha" },
    ],
    display: "'Unbounded Variable', sans-serif", displayName: "Unbounded",
    hud: "'Pixelify Sans Variable', monospace", hudName: "Pixelify Sans",
  },
  {
    id: "B",
    name: "Sangre y ceniza",
    claim: "La paleta roja del briefing original: hardcore clásico.",
    why: "Rojo sobre negro es el código universal de «aquí se muere». Muy legible y muy de cartel de película.",
    risk: "El logo es violeta: sobre una web roja parece pegado encima y pierde fuerza. Además se parece más a otras webs de servidores hardcore.",
    bg: "#07070A", fg: "#EDE6DA", accent: "#E3122C",
    swatches: [
      { hex: "#07070A", name: "Abismo" }, { hex: "#E3122C", name: "Sangre" }, { hex: "#FF4D2E", name: "Brasa" },
      { hex: "#EDE6DA", name: "Hueso" }, { hex: "#2A2A30", name: "Ceniza" }, { hex: "#FFB547", name: "Antorcha" },
    ],
    display: "'Anton', sans-serif", displayName: "Anton",
    hud: "'Silkscreen', monospace", hudName: "Silkscreen",
  },
  {
    id: "C",
    name: "Cripta de hueso",
    claim: "Piedra, hueso y silencio. El color solo aparece cuando pasa algo.",
    why: "Casi monocroma, muy editorial. El violeta queda como luz puntual (en línea, vivo, eventos), con lo que el logo es lo único que brilla de verdad.",
    risk: "Más elegante que épica: emociona menos a primera vista y luce menos en capturas.",
    bg: "#0D0C0E", fg: "#E9E2D6", accent: "#C9A6FF",
    swatches: [
      { hex: "#0D0C0E", name: "Cripta" }, { hex: "#3A363D", name: "Piedra" }, { hex: "#8C8490", name: "Polvo" },
      { hex: "#E9E2D6", name: "Hueso" }, { hex: "#C9A6FF", name: "Luz" }, { hex: "#FF3355", name: "Sangre" },
    ],
    display: "'Big Shoulders Variable', sans-serif", displayName: "Big Shoulders",
    hud: "'JetBrains Mono Variable', monospace", hudName: "JetBrains Mono",
    logoFilter: "saturate(.55)",
  },
];

export default function Direcciones() {
  return (
    <main className="container-x py-16 sm:py-24">
      <Link href="/" className="hud inline-flex min-h-11 items-center hover:text-accent">← Volver a la home</Link>
      <p className="hud hud-accent mt-6">Fase 1 · Punto de control</p>
      <h1 className="h-display mt-3 text-[clamp(2.25rem,8vw,5rem)]">Tres direcciones</h1>
      <p className="mt-5 max-w-[60ch] text-lg text-text-2">
        Las tres parten del logo. La home que has visto está hecha con la <strong className="text-hueso">A</strong>, que es
        la que recomiendo. Si prefieres otra, se cambia la paleta y la tipografía sin rehacer la web.
      </p>

      <div className="mt-12 grid gap-8">
        {DIRS.map((d) => (
          <article key={d.id} className={`border ${d.recommended ? "border-accent" : "border-line"} bg-surface`}>
            <div className="grid lg:grid-cols-[1.1fr_1fr]">
              {/* Mini maqueta */}
              <div className="relative overflow-hidden p-6 sm:p-10" style={{ background: d.bg, color: d.fg }}>
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{ background: `radial-gradient(ellipse 60% 70% at 78% 40%, ${d.accent}40, transparent 70%)` }}
                />
                <Image
                  src="/brand/senosdeath-iii-600.webp" alt="" width={600} height={627}
                  className="absolute -right-4 top-4 h-auto w-[46%] max-w-[260px]"
                  style={{ filter: d.logoFilter }}
                />
                <div className="relative max-w-[62%]">
                  <p style={{ fontFamily: d.hud, color: d.accent }} className="text-xs uppercase tracking-[0.14em]">
                    Edición III · Muerte permanente
                  </p>
                  <p style={{ fontFamily: d.display }} className="mt-3 text-[clamp(1.35rem,5.2vw,2.5rem)] font-extrabold uppercase leading-[0.95] [overflow-wrap:anywhere]">
                    Senosdeath <span style={{ color: d.accent }}>III</span>
                  </p>
                  <p className="mt-3 text-sm opacity-75">Doce entran. Uno queda.</p>
                  <p style={{ fontFamily: d.hud, borderColor: `${d.fg}33` }} className="mt-5 inline-flex items-center gap-2 border px-3 py-2 text-xs uppercase tracking-widest">
                    <span className="h-2 w-2 rounded-full bg-vivo" /> 5 conectados · <span style={{ color: d.accent }}>9/12</span>
                  </p>
                  <p style={{ fontFamily: d.display, color: d.accent }} className="mt-6 text-7xl font-extrabold leading-none sm:text-8xl">9</p>
                  <p style={{ fontFamily: d.hud }} className="mt-1 text-xs uppercase tracking-widest opacity-70">Quedan · de 12</p>
                </div>
              </div>
              {/* Ficha */}
              <div className="p-6 sm:p-10">
                <p className="hud flex flex-wrap items-center gap-3">
                  Dirección {d.id}
                  {d.recommended && <span className="bg-accent px-2 py-0.5 font-bold text-abismo">Recomendada</span>}
                </p>
                <h2 className="h-display mt-3 text-3xl sm:text-4xl">{d.name}</h2>
                <p className="mt-3 text-lg text-hueso">{d.claim}</p>
                <ul className="mt-6 grid grid-cols-6 gap-1.5">
                  {d.swatches.map((s) => (
                    <li key={s.hex}>
                      <span className="block aspect-square border border-line-hi" style={{ background: s.hex }} />
                      <span className="mt-1 block truncate text-[0.6875rem] text-text-2">{s.name}</span>
                    </li>
                  ))}
                </ul>
                <dl className="mt-6 grid gap-4 text-[0.9375rem]">
                  <div>
                    <dt className="hud">Tipografía</dt>
                    <dd className="mt-1 text-text-2">
                      Titulares <span className="text-hueso">{d.displayName}</span> · HUD y números{" "}
                      <span className="text-hueso">{d.hudName}</span> · Texto Inter · Datos JetBrains Mono
                    </dd>
                  </div>
                  <div>
                    <dt className="hud">Por qué sí</dt>
                    <dd className="mt-1 max-w-[60ch] text-text-2">{d.why}</dd>
                  </div>
                  <div>
                    <dt className="hud">Riesgo</dt>
                    <dd className="mt-1 max-w-[60ch] text-text-2">{d.risk}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </article>
        ))}
      </div>

      <section className="mt-12 border border-line bg-surface p-6 sm:p-10">
        <p className="hud hud-accent">Paletas de las otras eras</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {[
            { era: "i", name: "Senoscraft I", note: "Musgo y tierra: el mundo antes del miedo.", sw: ["#0B0F08", "#4B6B2A", "#8FD14F", "#A98B5D"] },
            { era: "ii", name: "Senoscraft II", note: "Hielo y cian: más fría, más técnica.", sw: ["#060C12", "#1F6F9C", "#5FE1FF", "#9FC4D8"] },
          ].map((e) => (
            <div key={e.era} data-era={e.era} className="border border-line p-5" style={{ background: "var(--era-bg)" }}>
              <p className="h-display text-2xl text-accent">{e.name}</p>
              <p className="mt-1 text-sm text-text-2">{e.note}</p>
              <div className="mt-4 flex gap-1.5">
                {e.sw.map((c) => <span key={c} className="h-10 flex-1 border border-line-hi" style={{ background: c }} />)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

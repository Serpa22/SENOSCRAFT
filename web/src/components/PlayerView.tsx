"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { formatAgo, formatSurvived, hash } from "@/lib/demo";
import { dayKey, fmtDate, fmtTime, useEditionEvents, useMissions } from "@/lib/hooks";
import { Skin3D } from "./Skin3D";
import { useStore } from "./store";

const DIM: Record<string, string> = { overworld: "Overworld", nether: "Nether", end: "End" };

function Share({ name }: { name: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const data = { title: `${name} · SENOSDEATH III`, url: location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch { /* cancelado */ }
  };
  return (
    <button onClick={share} className="btn" data-magnetic>
      <span aria-live="polite">{copied ? "Enlace copiado" : "Compartir cromo"}</span>
    </button>
  );
}

/** Mapa de calor: un cuadro por día de edición, más encendido cuanto más movimiento hubo. */
function Heatmap({ counts, start, now }: { counts: Map<string, number>; start: string; now: number }) {
  const days: { key: string; n: number }[] = [];
  const first = new Date(dayKey(start)).getTime();
  const last = new Date(dayKey(now)).getTime();
  for (let t = first; t <= last && days.length < 120; t += 86_400_000) {
    const key = new Date(t).toISOString().slice(0, 10);
    days.push({ key, n: counts.get(key) ?? 0 });
  }
  const max = Math.max(1, ...days.map((d) => d.n));
  return (
    <ol className="flex flex-wrap gap-1" aria-label="Actividad por día">
      {days.map((d, i) => (
        <li
          key={d.key}
          title={`Día ${i + 1}: ${d.n} ${d.n === 1 ? "evento" : "eventos"}`}
          className="h-6 w-6 border border-line"
          style={{ background: d.n ? `color-mix(in srgb, var(--accent) ${20 + (d.n / max) * 80}%, transparent)` : "var(--surface)" }}
        >
          <span className="sr-only">Día {i + 1}: {d.n} eventos</span>
        </li>
      ))}
    </ol>
  );
}

export function PlayerView() {
  const { nombre } = useParams<{ nombre: string }>();
  const name = decodeURIComponent(nombre ?? "");
  const { players, now, editionStart, mode, total } = useStore();
  const p = players.find((x) => x.name.toLowerCase() === name.toLowerCase());
  const events = useEditionEvents({ player: p?.name ?? name, limit: 400 });
  const missions = useMissions();

  if (!p) {
    return (
      <main className="container-x flex min-h-[80svh] flex-col items-center justify-center pt-16 text-center">
        <p className="hud hud-accent">Expediente no encontrado</p>
        <h1 className="h-display mt-4 break-words text-[clamp(2rem,8vw,4.5rem)]">«{name}» no está en la lista</h1>
        <p className="mt-4 max-w-md text-text-2">O no juega esta edición, o ha pedido no aparecer. En ambos casos, aquí no hay nada que ver.</p>
        <Link href="/senosdeath-iii#los-12" className="btn btn-primary mt-8">Ver a los {total}</Link>
      </main>
    );
  }

  const survived = p.alive
    ? now ? formatAgo(now - new Date(editionStart).getTime()) : "—"
    : p.diedAt ? formatSurvived(editionStart, p.diedAt) : "—";
  const advancements = (events ?? []).filter((e) => e.type === "advancement");
  const done = (missions ?? []).filter((m) => m.done.some((d) => d.name === p.name));
  const counts = new Map<string, number>();
  if (mode === "live") (events ?? []).forEach((e) => counts.set(dayKey(e.at), (counts.get(dayKey(e.at)) ?? 0) + 1));
  else if (now) {
    // Demostración: actividad inventada pero estable para cada nombre.
    const end = p.diedAt ? new Date(p.diedAt).getTime() : now;
    for (let t = new Date(editionStart).getTime(), i = 0; t <= end; t += 86_400_000, i++) counts.set(dayKey(t), 1 + (hash(p.name + i) % 6));
  }
  const stats = [
    ["Horas jugadas", `${p.hours.toFixed(1)} h`],
    [p.alive ? "Sobrevive" : "Sobrevivió", survived],
    ["Criaturas abatidas", p.mobKills.toLocaleString("es-ES")],
    ["Distancia recorrida", `${p.km.toLocaleString("es-ES")} km`],
  ];

  return (
    <main className="pt-16">
      <section className="relative isolate overflow-hidden border-b border-line">
        <div
          aria-hidden="true"
          className={`absolute inset-0 -z-10 ${p.alive
            ? "bg-[radial-gradient(ellipse_60%_80%_at_25%_40%,rgba(139,43,226,.4),transparent_70%)]"
            : "bg-[radial-gradient(ellipse_60%_80%_at_25%_40%,rgba(255,51,85,.16),transparent_70%)]"}`}
        />
        <div className="container-x grid items-center gap-6 py-10 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-12 lg:py-16">
          <div className="relative">
            <Skin3D name={p.name} uuid={p.uuid} dead={!p.alive} pose={p.alive ? "walk" : "idle"} className="mx-auto h-72 w-full max-w-xs sm:h-96 lg:max-w-none" />
            {!p.alive && (
              <span className="stamp absolute right-2 top-4 rotate-6 border-4 border-sangre bg-abismo/80 px-3 py-1 font-display text-3xl font-extrabold text-sangre">
                #{p.place}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className={`hud ${p.alive ? "text-vivo" : "!text-sangre"}`}>
              {p.alive ? (p.online ? `● Conectado · ${DIM[p.dimension ?? "overworld"]}` : "Con vida") : `Eliminado · Puesto #${p.place} de ${total}`}
            </p>
            <h1 className={`h-display mt-3 break-words text-[clamp(2.25rem,9vw,5.5rem)] ${p.alive ? "" : "text-text-2"}`}>{p.name}</h1>
            {p.title && <p className="mt-2 text-lg italic text-text-2">«{p.title}»</p>}
            {!p.alive && (
              <p className="mt-5 border-l-2 border-sangre pl-4 text-lg text-hueso">
                {p.cause}.{p.diedAt && <span className="block font-mono text-sm text-text-2">El {fmtDate(p.diedAt)} a las {fmtTime(p.diedAt)}</span>}
              </p>
            )}
            <dl className="mt-8 grid grid-cols-2 gap-px bg-line xl:grid-cols-4">
              {stats.map(([label, value]) => (
                <div key={label} className="bg-surface p-4">
                  <dt className="hud !text-[0.6875rem]">{label}</dt>
                  <dd className="mt-1 font-mono text-lg text-hueso">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 flex flex-wrap gap-3">
              <Share name={p.name} />
              <Link href="/senosdeath-iii#los-12" className="btn">← Los {total}</Link>
            </div>
          </div>
        </div>
      </section>

      <div className="container-x grid gap-12 py-14 lg:grid-cols-2">
        <section aria-labelledby="act-title">
          <h2 id="act-title" className="hud hud-accent">Actividad día a día</h2>
          <div className="mt-4">{now ? <Heatmap counts={counts} start={editionStart} now={now} /> : <div className="h-6" />}</div>
          {p.lastSeen && <p className="mt-4 text-sm text-text-3">Última vez en el servidor: {fmtDate(p.lastSeen)}, {fmtTime(p.lastSeen)}.</p>}

          <h2 className="hud hud-accent mt-12">Misiones completadas</h2>
          {done.length === 0 ? (
            <p className="mt-4 text-text-2">{p.alive ? "Ninguna todavía." : "No le dio tiempo a ninguna."}</p>
          ) : (
            <ul className="mt-4 flex flex-col gap-1.5">
              {done.map((m) => (
                <li key={m.id} className="flex items-center gap-3 border border-line bg-surface px-4 py-3">
                  <span className="text-accent" aria-hidden="true">✓</span>
                  <span className="flex-1">{m.title}</span>
                  <span className="font-mono text-xs text-text-3">{fmtDate(m.done.find((d) => d.name === p.name)!.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="adv-title">
          <h2 id="adv-title" className="hud hud-accent">Logros{advancements.length ? ` · ${advancements.length}` : ""}</h2>
          {advancements.length === 0 ? (
            <p className="mt-4 text-text-2">{!events ? "Cargando…" : p.alive ? "Aún no ha conseguido ninguno. Sin prisa: lo importante es seguir vivo." : "Se fue sin estrenar el casillero."}</p>
          ) : (
            <ol className="mt-4 flex flex-col gap-1.5">
              {advancements.slice(0, 40).map((e) => (
                <li key={e.id} className="flex items-baseline gap-3 border-l-2 border-antorcha bg-surface px-4 py-2.5">
                  <span className="flex-1">{e.text.replace(/^ha conseguido (el logro|el objetivo|el desafío) /, "").replace(/[«»]/g, "")}</span>
                  <time className="flex-none font-mono text-xs text-text-3">{fmtDate(e.at)}</time>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </main>
  );
}

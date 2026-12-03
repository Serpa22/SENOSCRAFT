"use client";

import { Mission, formatAgo } from "@/lib/demo";
import { fmtDate, useMissions } from "@/lib/hooks";
import { useStore } from "../store";
import { SectionTitle } from "./Head";

const KIND: Record<Mission["kind"], string> = { advancement: "Automática · logro", stat: "Automática · estadística", manual: "La validan los admins" };

function Card({ m, i }: { m: Mission; i: number }) {
  const { players, now } = useStore();
  const locked = !!m.startsAt && !!now && new Date(m.startsAt).getTime() > now;
  const done = new Set(m.done.map((d) => d.name));
  const pct = new Map(m.progress.map((p) => [p.name, p.pct]));
  const ratio = players.length ? done.size / players.length : 0;

  if (locked) {
    return (
      <li className="reveal chamfer relative overflow-hidden border border-line bg-surface p-5 sm:p-6" style={{ ["--d" as string]: `${i * 70}ms` }}>
        <div className="tv-noise" aria-hidden="true" />
        <p className="hud relative">Bloqueada</p>
        <h3 className="h-display relative mt-2 text-xl text-text-3">Misión clasificada</h3>
        <p className="relative mt-3 font-mono text-sm text-text-2">
          Se abre en <span className="text-hueso">{formatAgo(new Date(m.startsAt!).getTime() - now!)}</span>
        </p>
      </li>
    );
  }
  return (
    <li className="reveal chamfer border border-line bg-surface p-5 sm:p-6" style={{ ["--d" as string]: `${i * 70}ms` }}>
      <p className="hud">{KIND[m.kind]}</p>
      <h3 className="h-display mt-2 text-xl sm:text-2xl">{m.title}</h3>
      {m.description && <p className="mt-2 text-text-2">{m.description}</p>}
      {m.reward && (
        <p className="mt-3 text-sm"><span className="hud !text-xs text-antorcha">Recompensa</span> <span className="text-hueso">{m.reward}</span></p>
      )}
      <div className="mt-5 flex items-center gap-3">
        <div className="h-2 flex-1 bg-ceniza" role="progressbar" aria-valuemin={0} aria-valuemax={players.length} aria-valuenow={done.size} aria-label="Jugadores que la han completado">
          <div className="bar-fill h-full bg-accent" style={{ width: `${ratio * 100}%` }} />
        </div>
        <span className="font-pixel text-sm text-hueso">{done.size}/{players.length}</span>
      </div>
      <ul className="mt-4 flex flex-wrap gap-1.5">
        {players.map((p) => {
          const ok = done.has(p.name);
          const cls = ok
            ? "border-accent text-hueso"
            : !p.alive ? "border-line text-text-3 line-through decoration-sangre" : "border-line text-text-2";
          return (
            <li key={p.name} className={`border px-2 py-1 font-mono text-xs ${cls}`}>
              {ok && <span className="text-accent" aria-hidden="true">✓ </span>}
              {p.name}
              {!ok && pct.has(p.name) && <span className="text-antorcha"> {pct.get(p.name)} %</span>}
              <span className="sr-only">{ok ? " (completada)" : !p.alive ? " (eliminado sin completarla)" : " (pendiente)"}</span>
            </li>
          );
        })}
      </ul>
      {m.done[0] && (
        <p className="mt-4 text-sm text-text-3">Primero en lograrla: <span className="text-hueso">{m.done[0].name}</span>, el {fmtDate(m.done[0].at)}.</p>
      )}
    </li>
  );
}

export function Missions() {
  const missions = useMissions();
  return (
    <section id="misiones" data-section className="section-y border-y border-line bg-surface">
      <div className="container-x">
        <SectionTitle kicker="Encargos de los admins" lead="No dan vidas extra. Dan gloria, que dura más.">
          <span className="text-accent">Misiones</span>
        </SectionTitle>
        {missions && missions.length === 0 ? (
          <p className="reveal chamfer mt-10 border border-line bg-abismo p-8 text-center text-lg text-text-2">
            Los admins aún no han publicado misiones. <span className="text-hueso">Están tramando algo.</span>
          </p>
        ) : (
          <ul className="mt-10 grid gap-4 lg:grid-cols-2">
            {(missions ?? []).map((m, i) => <Card key={m.id} m={m} i={i} />)}
          </ul>
        )}
      </div>
    </section>
  );
}

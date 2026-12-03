"use client";

import { FeedEvent } from "@/lib/demo";
import { MILESTONES } from "@/lib/adv-es";
import { dayKey, editionDay, fmtDate, fmtTime, useEditionEvents } from "@/lib/hooks";
import { useStore } from "../store";
import { SectionTitle } from "./Head";

type Milestone = { id: string; at: number; tag: string; color: string; title: string; text: string };

/** De los eventos en bruto a los hitos que merecen quedar escritos. */
function milestones(events: FeedEvent[], live: boolean): Milestone[] {
  const out: Milestone[] = [];
  const seen = new Set<string>();
  let deaths = 0;
  [...events].sort((a, b) => a.at - b.at).forEach((e) => {
    if (e.type === "death") {
      deaths += 1;
      out.push({ id: e.id, at: e.at, tag: deaths === 1 ? "Primera sangre" : "Eliminación", color: "text-sangre border-sangre", title: e.player, text: e.text });
    } else if (e.type === "revive") {
      out.push({ id: e.id, at: e.at, tag: "Resurrección", color: "text-accent border-accent", title: e.player, text: e.text });
    } else if (e.type === "winner") {
      out.push({ id: e.id, at: e.at, tag: "Último en pie", color: "text-antorcha border-antorcha", title: e.player, text: "gana SENOSDEATH III." });
    } else if (e.type === "mission") {
      out.push({ id: e.id, at: e.at, tag: "Misión", color: "text-accent border-accent", title: e.player, text: e.text });
    } else if (e.type === "advancement") {
      if (live) {
        const name = e.ref && MILESTONES[e.ref];
        if (!name || seen.has(e.ref!)) return;
        seen.add(e.ref!);
        out.push({ id: e.id, at: e.at, tag: "Hito", color: "text-antorcha border-antorcha", title: name, text: `Lo consigue ${e.player}.` });
      } else {
        out.push({ id: e.id, at: e.at, tag: "Hito", color: "text-antorcha border-antorcha", title: e.player, text: e.text });
      }
    }
  });
  return out.reverse();
}

export function Chronicle() {
  const { mode, editionStart } = useStore();
  const events = useEditionEvents({ types: ["death", "revive", "advancement", "mission", "winner"], limit: 500 });
  const items = milestones(events ?? [], mode === "live");
  const days = new Map<string, Milestone[]>();
  items.forEach((m) => days.set(dayKey(m.at), [...(days.get(dayKey(m.at)) ?? []), m]));

  return (
    <section id="cronica" data-section className="section-y">
      <div className="container-x">
        <SectionTitle kicker="Para que conste" lead="Se escribe sola con lo que pasa en el servidor: las caídas y las primeras veces.">
          La <span className="text-accent">crónica</span>
        </SectionTitle>
        {events && items.length === 0 && (
          <p className="reveal chamfer mt-10 border border-line bg-surface p-8 text-center text-lg text-text-2">
            Todavía no ha pasado nada digno de contarse. <span className="text-hueso">Dadle tiempo.</span>
          </p>
        )}
        <div className="mt-10 flex flex-col gap-10">
          {[...days.entries()].map(([key, list]) => (
            <div key={key} className="reveal grid gap-4 md:grid-cols-[200px_1fr]">
              <div className="md:sticky md:top-32 md:self-start">
                <p className="h-display text-2xl text-hueso">Día {editionDay(list[0].at, editionStart)}</p>
                <p className="hud mt-1">{fmtDate(list[0].at)}</p>
              </div>
              <ol className="border-l border-line">
                {list.map((m) => (
                  <li key={m.id} className="relative pb-6 pl-6 last:pb-0">
                    <span aria-hidden="true" className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 border bg-abismo ${m.color}`} />
                    <p className="flex flex-wrap items-baseline gap-x-3">
                      <span className={`hud !text-xs ${m.color.split(" ")[0]}`}>{m.tag}</span>
                      <time className="font-mono text-xs text-text-3">{fmtTime(m.at)}</time>
                    </p>
                    <p className="mt-1 text-lg">
                      <strong className="font-display font-bold uppercase">{m.title}</strong>{" "}
                      <span className="text-text-2">{m.text}</span>
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

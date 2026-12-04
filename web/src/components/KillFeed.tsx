"use client";

import { FeedEvent, formatAgo } from "@/lib/demo";
import { Avatar } from "./Avatar";
import { useStore } from "./store";

const STYLE: Record<FeedEvent["type"], { label: string; color: string }> = {
  join: { label: "Entra", color: "text-vivo" },
  leave: { label: "Sale", color: "text-text-3" },
  death: { label: "Eliminado", color: "text-sangre" },
  advancement: { label: "Logro", color: "text-antorcha" },
  mission: { label: "Misión", color: "text-accent" },
  revive: { label: "Regresa", color: "text-accent" },
  winner: { label: "Ganador", color: "text-antorcha" },
};

export function KillFeed() {
  const { events, now, players } = useStore();
  const uuid = (name: string) => players.find((p) => p.name === name)?.uuid;
  return (
    <section aria-labelledby="feed-title" className="border-b border-line bg-abismo">
      <div className="container-x py-10">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 id="feed-title" className="hud flex items-center gap-2 !text-hueso">
            <span className="dot-live" aria-hidden="true" /> Kill feed en directo
          </h2>
          <span className="hud hidden sm:block">Sin recargar la página</span>
        </div>
        <ol className="flex flex-col gap-1.5" aria-live="polite" aria-relevant="additions">
          {events.slice(0, 5).map((e, i) => {
            const s = STYLE[e.type];
            return (
              <li
                key={e.id}
                className={`feed-in flex min-w-0 items-center gap-3 border-l-2 bg-surface px-3 py-2.5 sm:gap-4 sm:px-4 ${
                  e.type === "death" ? "border-sangre bg-sangre/10" : "border-ceniza"
                }`}
                style={{ opacity: Math.max(0.86, 1 - i * 0.03) }}
              >
                <Avatar name={e.player} uuid={uuid(e.player)} dead={e.type === "death"} className="h-7 w-7 flex-none" />
                <span className={`hud w-[4.6rem] flex-none !text-[0.6875rem] sm:w-[5.5rem] sm:!text-xs ${s.color}`}>{s.label}</span>
                <p className="min-w-0 flex-1 truncate text-sm sm:text-[0.9375rem]">
                  <strong className="font-semibold">{e.player}</strong>{" "}
                  <span className="text-text-2">{e.text}</span>
                </p>
                <time className="hidden flex-none font-mono text-xs text-text-3 sm:block">
                  {now ? `hace ${formatAgo(now - e.at)}` : ""}
                </time>
              </li>
            );
          })}
          {events.length === 0 && <li className="h-[232px]" aria-hidden="true" />}
        </ol>
      </div>
    </section>
  );
}

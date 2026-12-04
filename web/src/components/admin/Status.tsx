"use client";

import { useEffect, useState } from "react";
import { Card, type Ctx, when } from "./ui";

type Health = { last_heartbeat_at: string | null; queue_size: number | null; avg_lag_ms: number | null; last_error: string | null; last_error_at: string | null };

export function StatusPanel({ db, edition }: Ctx) {
  const [health, setHealth] = useState<Health | null>(null);
  const [facts, setFacts] = useState<[string, string][]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let off = false;
    const id = edition.id;
    Promise.all([
      db.from("bridge_health").select("last_heartbeat_at, queue_size, avg_lag_ms, last_error, last_error_at").eq("edition_id", id).maybeSingle(),
      db.from("v_edition_summary").select("total_players, alive, online").eq("edition_id", id).maybeSingle(),
      db.from("map_snapshots").select("day, publish_at").eq("edition_id", id).order("day", { ascending: false }).limit(1).maybeSingle(),
      db.from("events").select("at").eq("edition_id", id).order("at", { ascending: false }).limit(1).maybeSingle(),
      db.from("media").select("id", { count: "exact", head: true }).eq("edition_id", id).eq("approved", false),
    ]).then(([h, s, m, e, pending]) => {
      if (off) return;
      setHealth((h.data as Health | null) ?? null);
      setFacts([
        ["Jugadores", s.data ? `${s.data.alive} vivos de ${s.data.total_players} · ${s.data.online} dentro` : "—"],
        ["Último evento", when(e.data?.at)],
        ["Último mapa", m.data ? `${m.data.day} · visible desde ${when(m.data.publish_at)}` : "Ninguno"],
        ["Galería por aprobar", String(pending.count ?? 0)],
      ]);
    });
    const t = setTimeout(() => setTick((n) => n + 1), 20_000);
    return () => { off = true; clearTimeout(t); };
  }, [db, edition.id, tick]);

  const seen = health?.last_heartbeat_at ? Date.parse(health.last_heartbeat_at) : 0;
  // eslint-disable-next-line react-hooks/purity -- se recalcula con cada refresco de datos
  const ago = seen ? Math.round((Date.now() - seen) / 1000) : null;
  const ok = ago !== null && ago < 90;
  return (
    <>
      <Card title="El puente" aside={<span className={`hud !text-xs ${ok ? "text-vivo" : "text-sangre"}`}>{ok ? "● Conectado" : "● Sin señal"}</span>}>
        <p className="text-text-2">
          {ago === null ? "Todavía no ha dado señales en esta edición."
            : ok ? `Último latido hace ${ago} s. Todo en orden.`
            : `Último latido: ${when(health?.last_heartbeat_at)}. Si el ordenador del puente está apagado, la web se queda con lo último que supo; al encenderlo se pone al día sola.`}
        </p>
        <dl className="mt-5 grid grid-cols-2 gap-px bg-line sm:grid-cols-3">
          {[["En cola", health?.queue_size ?? "—"], ["Retraso medio", health?.avg_lag_ms != null ? `${health.avg_lag_ms} ms` : "—"], ["Último error", health?.last_error ? when(health.last_error_at) : "Ninguno"]].map(([k, v]) => (
            <div key={String(k)} className="bg-abismo p-4"><dt className="hud !text-[0.6875rem]">{k}</dt><dd className="mt-1 font-mono text-hueso">{v}</dd></div>
          ))}
        </dl>
        {health?.last_error && <p className="mt-4 break-words border border-line bg-abismo p-3 font-mono text-sm text-antorcha">{health.last_error}</p>}
      </Card>
      <Card title={edition.name}>
        <dl className="grid gap-px bg-line sm:grid-cols-2">
          {facts.map(([k, v]) => <div key={k} className="bg-abismo p-4"><dt className="hud !text-[0.6875rem]">{k}</dt><dd className="mt-1 text-hueso">{v}</dd></div>)}
        </dl>
      </Card>
    </>
  );
}

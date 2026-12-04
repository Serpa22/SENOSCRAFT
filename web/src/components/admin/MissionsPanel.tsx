"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, type Ctx, danger, Field, fromLocal, input, small, toLocal, useAction } from "./ui";

type Mission = {
  id: string; title: string; description: string | null; type: "advancement" | "stat" | "manual"; config: Record<string, unknown>;
  reward: string | null; starts_at: string | null; ends_at: string | null; sort: number; published: boolean;
};
type Draft = { id: string | null; title: string; description: string; type: Mission["type"]; advancement: string; stat: string; target: string; reward: string; starts: string; ends: string; published: boolean };
const EMPTY: Draft = { id: null, title: "", description: "", type: "manual", advancement: "", stat: "", target: "1", reward: "", starts: "", ends: "", published: false };
const KIND = { manual: "La validáis vosotros", advancement: "Automática: un logro del juego", stat: "Automática: una estadística" };

export function MissionsPanel({ db, edition }: Ctx) {
  const [list, setList] = useState<Mission[] | null>(null);
  const [players, setPlayers] = useState<{ id: string; name: string }[]>([]);
  const [done, setDone] = useState<Map<string, Set<string>>>(new Map());
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pick, setPick] = useState<Record<string, string>>({});
  const { busy, run, note } = useAction();

  const load = useCallback(async () => {
    const [m, r] = await Promise.all([
      db.from("missions").select("id, title, description, type, config, reward, starts_at, ends_at, sort, published, mission_progress(player_id, completed_at)").eq("edition_id", edition.id).order("sort"),
      db.from("v_roster").select("player_id, name").eq("edition_id", edition.id).order("name"),
    ]);
    const rows = (m.data ?? []) as (Mission & { mission_progress: { player_id: string; completed_at: string | null }[] })[];
    setList(rows);
    setDone(new Map(rows.map((x) => [x.id, new Set(x.mission_progress.filter((p) => p.completed_at).map((p) => p.player_id))])));
    setPlayers((r.data ?? []).map((x) => ({ id: x.player_id as string, name: x.name as string })));
  }, [db, edition.id]);
  useEffect(() => { queueMicrotask(load); }, [load]);

  const edit = (m: Mission) => setDraft({
    id: m.id, title: m.title, description: m.description ?? "", type: m.type, advancement: String(m.config.advancement ?? ""),
    stat: String(m.config.stat ?? ""), target: String(m.config.target ?? 1), reward: m.reward ?? "", starts: toLocal(m.starts_at), ends: toLocal(m.ends_at), published: m.published,
  });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const config = draft.type === "advancement" ? { advancement: draft.advancement.trim() }
      : draft.type === "stat" ? { stat: draft.stat.trim(), target: Math.max(1, Number(draft.target) || 1) } : {};
    const row = {
      edition_id: edition.id, title: draft.title.trim(), description: draft.description.trim() || null, type: draft.type, config,
      reward: draft.reward.trim() || null, starts_at: fromLocal(draft.starts), ends_at: fromLocal(draft.ends), published: draft.published,
    };
    const ok = await run(() => draft.id ? db.from("missions").update(row).eq("id", draft.id) : db.from("missions").insert({ ...row, sort: (list?.length ?? 0) + 1 }),
      draft.published ? "Misión guardada y publicada." : "Misión guardada como borrador.");
    if (ok) { setDraft(null); load(); }
  };
  const remove = async (m: Mission) => {
    if (!window.confirm(`¿Borrar la misión «${m.title}»? Se pierde también quién la había completado.`)) return;
    if (await run(() => db.from("missions").delete().eq("id", m.id), "Misión borrada.")) load();
  };
  const move = async (i: number, step: number) => {
    const a = list![i], b = list![i + step];
    if (!b) return;
    await run(async () => {
      const r = await db.from("missions").update({ sort: b.sort }).eq("id", a.id);
      return r.error ? r : db.from("missions").update({ sort: a.sort === b.sort ? a.sort + step : a.sort }).eq("id", b.id);
    }, "Orden cambiado.");
    load();
  };
  const complete = async (m: Mission) => {
    const player = pick[m.id];
    if (!player) return;
    if (await run(() => db.rpc("admin_complete_mission", { p_mission: m.id, p_player: player }), "Apuntado. Sale en la web y en el feed.")) load();
  };
  const set = (patch: Partial<Draft>) => setDraft((d) => d && { ...d, ...patch });

  return (
    <>
      <Card title={`Misiones de ${edition.name}`} aside={!draft && <button onClick={() => setDraft(EMPTY)} className="btn btn-primary !min-h-11">Nueva misión</button>}>
        {draft && (
          <form onSubmit={save} className="mb-6 grid gap-4 border border-line-hi bg-abismo p-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Título"><input required maxLength={80} value={draft.title} onChange={(e) => set({ title: e.target.value })} className={input} /></Field></div>
            <div className="sm:col-span-2"><Field label="Descripción" hint="Qué hay que hacer, en una o dos frases."><textarea rows={2} maxLength={400} value={draft.description} onChange={(e) => set({ description: e.target.value })} className={input} /></Field></div>
            <Field label="Cómo se comprueba">
              <select value={draft.type} onChange={(e) => set({ type: e.target.value as Draft["type"] })} className={input}>
                {Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="Recompensa" hint="Opcional."><input maxLength={120} value={draft.reward} onChange={(e) => set({ reward: e.target.value })} className={input} /></Field>
            {draft.type === "advancement" && (
              <div className="sm:col-span-2"><Field label="Identificador del logro" hint="Tal cual lo llama el juego. Ejemplos: minecraft:story/enter_the_nether · minecraft:end/kill_dragon · minecraft:nether/obtain_blaze_rod">
                <input required value={draft.advancement} onChange={(e) => set({ advancement: e.target.value })} className={`${input} font-mono`} placeholder="minecraft:story/mine_diamond" />
              </Field></div>
            )}
            {draft.type === "stat" && (
              <>
                <Field label="Estadística" hint="Grupo/objeto. Ejemplos: minecraft:killed/minecraft:zombie · minecraft:mined/minecraft:diamond_ore · minecraft:custom/minecraft:walk_one_cm">
                  <input required value={draft.stat} onChange={(e) => set({ stat: e.target.value })} className={`${input} font-mono`} placeholder="minecraft:killed/minecraft:zombie" />
                </Field>
                <Field label="Cuánto hace falta"><input type="number" min={1} required value={draft.target} onChange={(e) => set({ target: e.target.value })} className={input} /></Field>
              </>
            )}
            <Field label="Se abre el" hint="Vacío: abierta desde ya. Con fecha futura sale como «misión clasificada»."><input type="datetime-local" value={draft.starts} onChange={(e) => set({ starts: e.target.value })} className={input} /></Field>
            <Field label="Se cierra el" hint="Opcional."><input type="datetime-local" value={draft.ends} onChange={(e) => set({ ends: e.target.value })} className={input} /></Field>
            <label className="flex min-h-11 items-center gap-3 sm:col-span-2">
              <input type="checkbox" checked={draft.published} onChange={(e) => set({ published: e.target.checked })} className="h-5 w-5 accent-[var(--accent)]" />
              <span className="text-hueso">Publicada (visible en la web)</span>
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <button disabled={busy} className="btn btn-primary !min-h-11">{draft.id ? "Guardar cambios" : "Crear misión"}</button>
              <button type="button" onClick={() => setDraft(null)} className={small}>Cancelar</button>
            </div>
          </form>
        )}
        {list === null ? <p className="text-text-3">Cargando…</p> : list.length === 0 ? (
          <p className="text-text-2">No hay misiones. Crea la primera: mientras esté en borrador, solo la veis los admins.</p>
        ) : (
          <ul className="space-y-3">
            {list.map((m, i) => {
              const got = done.get(m.id) ?? new Set();
              const pending = players.filter((p) => !got.has(p.id));
              return (
                <li key={m.id} className="border border-line bg-abismo p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className={`hud !text-[0.6875rem] ${m.published ? "text-vivo" : "text-antorcha"}`}>{m.published ? "Publicada" : "Borrador"} · {KIND[m.type]}</p>
                      <p className="mt-1 font-display font-extrabold uppercase text-hueso">{m.title}</p>
                      <p className="mt-1 text-sm text-text-3">Completada por {got.size} de {players.length}{m.type !== "manual" && <> · <span className="font-mono">{String(m.config.advancement ?? m.config.stat)}</span></>}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label="Subir" className={small}>↑</button>
                      <button disabled={busy || i === list.length - 1} onClick={() => move(i, 1)} aria-label="Bajar" className={small}>↓</button>
                      <button disabled={busy} onClick={() => edit(m)} className={small}>Editar</button>
                      <button disabled={busy} onClick={() => remove(m)} className={danger}>Borrar</button>
                    </div>
                  </div>
                  {pending.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <select aria-label={`Jugador que ha completado «${m.title}»`} value={pick[m.id] ?? ""} onChange={(e) => setPick((p) => ({ ...p, [m.id]: e.target.value }))} className={`${input} !w-auto`}>
                        <option value="">Dar por completada a…</option>
                        {pending.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                      <button disabled={busy || !pick[m.id]} onClick={() => complete(m)} className={small}>Apuntar</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {note}
      </Card>
    </>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, type Ctx, danger, small, useAction } from "./ui";

type Row = { player_id: string; name: string; status: string; elimination_place: number | null; hours_played: number; online: boolean; death_message: string | null; hidden: boolean };

export function PlayersPanel({ db, edition, reloadEditions }: Ctx) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const { busy, run, note } = useAction();

  const load = useCallback(async () => {
    const [r, p] = await Promise.all([
      db.from("v_roster").select("player_id, name, status, elimination_place, hours_played, online, death_message").eq("edition_id", edition.id),
      db.from("players").select("id, hidden"),
    ]);
    const hidden = new Map((p.data ?? []).map((x) => [x.id as string, x.hidden as boolean]));
    setRows(((r.data ?? []) as Omit<Row, "hidden">[]).map((x) => ({ ...x, hidden: hidden.get(x.player_id) ?? false }))
      .sort((a, b) => (a.status === "eliminated" ? 1 : 0) - (b.status === "eliminated" ? 1 : 0) || a.name.localeCompare(b.name)));
  }, [db, edition.id]);
  useEffect(() => { queueMicrotask(load); }, [load]);

  const act = async (fn: () => PromiseLike<{ error: { message: string } | null }>, done: string) => {
    if (await run(fn, done)) { await load(); await reloadEditions(); }
  };
  const eliminate = (r: Row) => {
    const how = window.prompt(`Vas a ELIMINAR a ${r.name} a mano. Úsalo solo si murió en el juego y la web no se enteró.\n\n¿Cómo murió? (se verá en la web tras su nombre; por ejemplo: «cayó desde muy alto»)`, "");
    if (how === null) return;
    act(() => db.rpc("admin_eliminate", { p_edition: edition.id, p_player: r.player_id, p_message: how }), `${r.name} queda eliminado.`);
  };
  const revive = (r: Row) => {
    if (!window.confirm(`¿Devolver a ${r.name} a la partida? Se borra su eliminación de la web (su tumba y su puesto).`)) return;
    act(() => db.rpc("admin_revert_elimination", { p_edition: edition.id, p_player: r.player_id }), `${r.name} vuelve a estar vivo.`);
  };
  const crown = (r: Row) => {
    if (!window.confirm(`¿Proclamar a ${r.name} ganador de ${edition.name}? La web lo anunciará a todo el mundo.`)) return;
    act(() => db.rpc("admin_declare_winner", { p_edition: edition.id, p_player: r.player_id }), `${r.name} es el ganador.`);
  };
  const hide = (r: Row) => {
    if (!r.hidden && !window.confirm(`¿Ocultar a ${r.name}? Desaparece de toda la web (listas, muertes, crónica). Sus datos se conservan por si quiere volver.`)) return;
    act(() => db.from("players").update({ hidden: !r.hidden }).eq("id", r.player_id), r.hidden ? `${r.name} vuelve a verse.` : `${r.name} ya no aparece en la web.`);
  };

  return (
    <Card title={`Jugadores de ${edition.name}`} aside={<button onClick={load} className={small}>Actualizar</button>}>
      <p className="text-text-2">Lo normal es no tocar nada: el puente lo lleva solo. Esto es para corregir cuando algo se le escapa.</p>
      {rows === null ? <p className="mt-4 text-text-3">Cargando…</p> : rows.length === 0 ? (
        <p className="mt-4 text-text-3">Aún no ha entrado nadie al servidor en esta edición.</p>
      ) : (
        <ul className="mt-5 divide-y divide-line border border-line">
          {rows.map((r) => {
            const dead = r.status === "eliminated";
            const won = edition.winner_player_id === r.player_id;
            return (
              <li key={r.player_id} className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-abismo p-3">
                <div className="min-w-40 flex-1">
                  <p className={`font-display text-sm font-extrabold uppercase ${r.hidden ? "text-text-3 line-through" : "text-hueso"}`}>
                    {r.name}{won && <span className="text-antorcha"> · ganador</span>}
                  </p>
                  <p className="text-sm text-text-3">
                    {dead ? `Eliminado #${r.elimination_place ?? "?"} · ${r.death_message ?? "sin detalle"}` : r.online ? "Vivo · dentro ahora" : "Vivo"} · {Number(r.hours_played).toFixed(1)} h{r.hidden ? " · oculto" : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {dead ? <button disabled={busy} onClick={() => revive(r)} className={small}>Revivir</button>
                    : <button disabled={busy} onClick={() => eliminate(r)} className={danger}>Eliminar</button>}
                  {!dead && !won && <button disabled={busy} onClick={() => crown(r)} className={small}>Ganador</button>}
                  <button disabled={busy} onClick={() => hide(r)} className={small}>{r.hidden ? "Mostrar" : "Ocultar"}</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {note}
    </Card>
  );
}

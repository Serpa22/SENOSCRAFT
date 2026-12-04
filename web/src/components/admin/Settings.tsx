"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, type Ctx, danger, Field, input, small, useAction } from "./ui";

export function SettingsPanel({ db, email }: Ctx) {
  const [s, setS] = useState<{ banner: string; delay: string; address: string; showAddress: boolean; autoWinner: boolean } | null>(null);
  const [admins, setAdmins] = useState<string[]>([]);
  const [newAdmin, setNewAdmin] = useState("");
  const a = useAction(), b = useAction();

  const load = useCallback(async () => {
    const [set, adm] = await Promise.all([db.from("settings").select("key, value, is_public"), db.from("admins").select("email").order("added_at")]);
    const m = new Map((set.data ?? []).map((r) => [r.key as string, r]));
    setS({
      banner: typeof m.get("banner")?.value === "string" ? m.get("banner")!.value : "",
      delay: String(m.get("map_delay_days")?.value ?? 1),
      address: typeof m.get("server_address")?.value === "string" ? m.get("server_address")!.value : "",
      showAddress: m.get("server_address")?.is_public === true,
      autoWinner: m.get("auto_winner")?.value !== false,
    });
    setAdmins((adm.data ?? []).map((r) => r.email as string));
  }, [db]);
  useEffect(() => { queueMicrotask(load); }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!s) return;
    const now = new Date().toISOString();
    await a.run(() => db.from("settings").upsert([
      { key: "banner", value: s.banner.trim() || null, is_public: true, updated_at: now },
      { key: "map_delay_days", value: Number(s.delay), is_public: true, updated_at: now },
      { key: "server_address", value: s.address.trim() || null, is_public: s.showAddress && !!s.address.trim(), updated_at: now },
      { key: "show_server_ip", value: s.showAddress && !!s.address.trim(), is_public: true, updated_at: now },
      { key: "auto_winner", value: s.autoWinner, is_public: false, updated_at: now },
    ]));
    load();
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await b.run(() => db.rpc("admin_add_admin", { p_email: newAdmin }), "Añadido. Ya puede pedir su enlace en /admin.")) { setNewAdmin(""); load(); }
  };
  const remove = async (mail: string) => {
    if (!window.confirm(`¿Quitar a ${mail} de los admins? Dejará de poder entrar al panel.`)) return;
    if (await b.run(() => db.rpc("admin_remove_admin", { p_email: mail }), "Quitado.")) load();
  };

  if (!s) return <p className="text-text-3">Cargando…</p>;
  return (
    <>
      <Card title="La web">
        <form onSubmit={save} className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Aviso en lo alto de la web" hint="Una frase para todo el mundo («Esta noche, evento a las 22:00»). Vacío: no sale nada.">
            <input maxLength={160} value={s.banner} onChange={(e) => setS({ ...s, banner: e.target.value })} className={input} />
          </Field></div>
          <Field label="Retraso del mapa" hint="Cuánto tarda en publicarse cada captura diaria. Cuanto más, menos sirve para localizar a nadie. Se aplica a los mapas nuevos.">
            <select value={s.delay} onChange={(e) => setS({ ...s, delay: e.target.value })} className={input}>
              <option value="0">Sin retraso</option><option value="1">1 día (recomendado)</option><option value="3">3 días</option>
            </select>
          </Field>
          <div>
            <Field label="Dirección del servidor" hint="Solo se guarda aquí; no está en el código de la web.">
              <input value={s.address} onChange={(e) => setS({ ...s, address: e.target.value })} className={`${input} font-mono`} placeholder="ip:puerto" autoComplete="off" />
            </Field>
            <label className="mt-2 flex min-h-11 items-center gap-3">
              <input type="checkbox" checked={s.showAddress} onChange={(e) => setS({ ...s, showAddress: e.target.checked })} className="h-5 w-5 accent-[var(--accent)]" />
              <span className="text-hueso">Enseñarla en la página «Servidor»</span>
            </label>
            {s.showAddress && <p className="text-sm text-antorcha">Cualquiera que visite la web la verá. Con lista blanca no podrán entrar, pero sí intentarlo.</p>}
          </div>
          <label className="flex min-h-11 items-center gap-3 sm:col-span-2">
            <input type="checkbox" checked={s.autoWinner} onChange={(e) => setS({ ...s, autoWinner: e.target.checked })} className="h-5 w-5 accent-[var(--accent)]" />
            <span className="text-hueso">Proclamar ganador automáticamente cuando solo quede uno vivo</span>
          </label>
          <div className="sm:col-span-2"><button disabled={a.busy} className="btn btn-primary !min-h-11">Guardar ajustes</button>{a.note}</div>
        </form>
      </Card>
      <Card title="Admins">
        <p className="text-text-2">Quien esté en esta lista puede entrar al panel con un enlace a su correo. Los correos no se enseñan en ninguna parte de la web.</p>
        <ul className="mt-4 divide-y divide-line border border-line">
          {admins.map((m) => (
            <li key={m} className="flex flex-wrap items-center justify-between gap-3 bg-abismo p-3">
              <span className="break-all font-mono text-sm text-hueso">{m}{m.toLowerCase() === email.toLowerCase() && <span className="text-text-3"> (tú)</span>}</span>
              {m.toLowerCase() !== email.toLowerCase() && <button disabled={b.busy} onClick={() => remove(m)} className={danger}>Quitar</button>}
            </li>
          ))}
        </ul>
        <form onSubmit={add} className="mt-4 flex flex-wrap items-end gap-2">
          <div className="min-w-56 flex-1"><Field label="Añadir admin"><input type="email" required value={newAdmin} onChange={(e) => setNewAdmin(e.target.value)} className={input} placeholder="correo@ejemplo.com" /></Field></div>
          <button disabled={b.busy} className={small}>Añadir</button>
        </form>
        {b.note}
      </Card>
    </>
  );
}

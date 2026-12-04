"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, type Ctx, type EditionRow, Field, fromLocal, input, small, toLocal, useAction, when } from "./ui";

const STATUS = { active: "Activa", archive: "Archivo", upcoming: "Próximamente" };
const PALETTES: [string, string, string][] = [
  ["Fuego violeta", "#e23bff", "#8b2be2"], ["Hierba", "#8fd14f", "#4b6b2a"], ["Hielo", "#5fe1ff", "#1f6f9c"],
  ["Lava", "#ff7a2f", "#a8320f"], ["Oro", "#ffcf4a", "#9c6a12"], ["Sangre", "#ff4d6a", "#8f1230"],
];
const slugify = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

function EditForm({ e, ctx, onDone }: { e: EditionRow; ctx: Ctx; onDone: () => void }) {
  const [d, setD] = useState({ name: e.name, tagline: e.copy.tagline ?? "", story: e.copy.story ?? "", starts: toLocal(e.starts_at), ends: toLocal(e.ends_at), max: String(e.max_players) });
  const { busy, run, note } = useAction();
  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const ok = await run(() => ctx.db.from("editions").update({
      name: d.name.trim(), copy: { ...e.copy, tagline: d.tagline.trim(), story: d.story.trim() },
      starts_at: fromLocal(d.starts), ends_at: fromLocal(d.ends), max_players: Math.max(2, Number(d.max) || 12),
    }).eq("id", e.id));
    if (ok) { await ctx.reloadEditions(); onDone(); }
  };
  return (
    <form onSubmit={save} className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
      <Field label="Nombre"><input required value={d.name} onChange={(x) => setD({ ...d, name: x.target.value })} className={input} /></Field>
      <Field label="Plazas"><input type="number" min={2} max={100} value={d.max} onChange={(x) => setD({ ...d, max: x.target.value })} className={input} /></Field>
      <div className="sm:col-span-2"><Field label="Lema" hint="Una frase bajo el título de su página."><input maxLength={120} value={d.tagline} onChange={(x) => setD({ ...d, tagline: x.target.value })} className={input} /></Field></div>
      <div className="sm:col-span-2"><Field label="La historia" hint="Lo que pasó, contado como queráis. Deja una línea en blanco entre párrafos. Al escribir algo aquí, el archivo deja de estar «sellado».">
        <textarea rows={6} maxLength={6000} value={d.story} onChange={(x) => setD({ ...d, story: x.target.value })} className={input} />
      </Field></div>
      <Field label="Empezó / empieza"><input type="datetime-local" value={d.starts} onChange={(x) => setD({ ...d, starts: x.target.value })} className={input} /></Field>
      <Field label="Terminó"><input type="datetime-local" value={d.ends} onChange={(x) => setD({ ...d, ends: x.target.value })} className={input} /></Field>
      <div className="flex gap-2 sm:col-span-2">
        <button disabled={busy} className="btn btn-primary !min-h-11">Guardar</button>
        <button type="button" onClick={onDone} className={small}>Cancelar</button>
      </div>
      <div className="sm:col-span-2">{note}</div>
    </form>
  );
}

/** Asistente de nueva edición, en tres pasos. La crea como «próximamente»: no toca la que está en marcha. */
function Wizard({ ctx, onDone }: { ctx: Ctx; onDone: () => void }) {
  const next = Math.max(0, ...ctx.editions.map((e) => e.number)) + 1;
  const [step, setStep] = useState(0);
  const [d, setD] = useState({ name: "", slug: "", number: String(next), starts: "", max: "12", tagline: "", palette: 0 });
  const { busy, run, note } = useAction();
  const slug = d.slug || slugify(d.name);
  const create = async () => {
    const [, accent, deep] = PALETTES[d.palette];
    const ok = await run(() => ctx.db.rpc("admin_create_edition", {
      p_slug: slug, p_name: d.name.trim().toUpperCase(), p_number: Number(d.number) || next, p_starts: fromLocal(d.starts),
      p_max: Number(d.max) || 12, p_palette: { accent, deep }, p_copy: { tagline: d.tagline.trim() },
    }), "Edición creada.");
    if (ok) { await ctx.reloadEditions(); onDone(); }
  };
  const canNext = step === 0 ? d.name.trim().length >= 2 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) : true;
  return (
    <div className="border border-line-hi bg-abismo p-4">
      <p className="hud hud-accent !text-xs">Nueva edición · Paso {step + 1} de 3</p>
      {step === 0 && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Nombre"><input autoFocus value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} className={input} placeholder="SENOSCRAFT IV" /></Field>
          <Field label="Número"><input type="number" min={1} value={d.number} onChange={(e) => setD({ ...d, number: e.target.value })} className={input} /></Field>
          <div className="sm:col-span-2"><Field label="Dirección en la web" hint={`Quedará en /${slug || "…"}. Solo minúsculas, números y guiones. No se puede cambiar después.`}>
            <input value={d.slug} onChange={(e) => setD({ ...d, slug: slugify(e.target.value) })} className={`${input} font-mono`} placeholder={slugify(d.name) || "senoscraft-iv"} />
          </Field></div>
        </div>
      )}
      {step === 1 && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Cuándo empieza" hint="Puedes dejarlo vacío y ponerlo más tarde."><input type="datetime-local" value={d.starts} onChange={(e) => setD({ ...d, starts: e.target.value })} className={input} /></Field>
          <Field label="Plazas"><input type="number" min={2} max={100} value={d.max} onChange={(e) => setD({ ...d, max: e.target.value })} className={input} /></Field>
          <div className="sm:col-span-2"><Field label="Lema" hint="Una frase. Ejemplo: «Doce entran. Uno queda.»"><input maxLength={120} value={d.tagline} onChange={(e) => setD({ ...d, tagline: e.target.value })} className={input} /></Field></div>
        </div>
      )}
      {step === 2 && (
        <div className="mt-4">
          <p className="hud !text-xs text-hueso">Color de la edición</p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Color de la edición">
            {PALETTES.map(([name, accent, deep], i) => (
              <button key={name} type="button" role="radio" aria-checked={d.palette === i} onClick={() => setD({ ...d, palette: i })}
                className="flex min-h-14 items-center gap-3 border border-line px-3 text-left text-hueso aria-checked:border-hueso">
                <span aria-hidden="true" className="h-8 w-8 flex-none" style={{ background: `linear-gradient(135deg, ${accent}, ${deep})` }} />{name}
              </button>
            ))}
          </div>
          <p className="mt-5 text-text-2">
            Se creará <strong className="text-hueso">{d.name.trim().toUpperCase()}</strong> en <span className="font-mono text-hueso">/{slug}</span> como «próximamente»,
            con su cuenta atrás. La edición en marcha no se toca hasta que pulses «Activar».
          </p>
        </div>
      )}
      <div className="mt-5 flex gap-2">
        {step > 0 && <button type="button" onClick={() => setStep(step - 1)} className={small}>Atrás</button>}
        {step < 2 ? <button type="button" disabled={!canNext} onClick={() => setStep(step + 1)} className="btn btn-primary !min-h-11 disabled:opacity-40">Siguiente</button>
          : <button type="button" disabled={busy} onClick={create} className="btn btn-primary !min-h-11">Crear edición</button>}
        <button type="button" onClick={onDone} className={small}>Cancelar</button>
      </div>
      {note}
    </div>
  );
}

export function EditionsPanel(ctx: Ctx) {
  const [editing, setEditing] = useState<string | null>(null);
  const [wizard, setWizard] = useState(false);
  const { busy, run, note } = useAction();
  const activate = async (e: EditionRow) => {
    const current = ctx.editions.find((x) => x.status === "active");
    if (!window.confirm(`Vas a ACTIVAR ${e.name}.\n\n${current ? `${current.name} pasará al archivo y dejará de recibir datos. ` : ""}Desde ese momento, todo lo que cuente el puente (entradas, muertes, mapa) se apuntará en ${e.name}.\n\nHazlo solo cuando el servidor ya tenga el mundo nuevo. ¿Seguir?`)) return;
    if (await run(() => ctx.db.rpc("admin_activate_edition", { p_edition: e.id }), `${e.name} es ahora la edición activa.`)) ctx.reloadEditions();
  };
  return (
    <Card title="Ediciones" aside={!wizard && <button onClick={() => setWizard(true)} className="btn btn-primary !min-h-11">Nueva edición</button>}>
      {wizard && <div className="mb-5"><Wizard ctx={ctx} onDone={() => setWizard(false)} /></div>}
      <ul className="space-y-3">
        {ctx.editions.map((e) => (
          <li key={e.id} className="border border-line bg-abismo p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className={`hud !text-[0.6875rem] ${e.status === "active" ? "text-vivo" : e.status === "upcoming" ? "text-antorcha" : ""}`}>{STATUS[e.status]} · Edición {e.number}</p>
                <p className="mt-1 font-display font-extrabold uppercase text-hueso">{e.name}</p>
                <p className="mt-1 text-sm text-text-3">Empieza: {when(e.starts_at)}{e.ends_at ? ` · Termina: ${when(e.ends_at)}` : ""} · {e.max_players} plazas</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Link href={`/${e.slug}`} className={`${small} inline-flex items-center`}>Ver página</Link>
                <button onClick={() => setEditing(editing === e.id ? null : e.id)} className={small}>Editar</button>
                {e.status !== "active" && <button disabled={busy} onClick={() => activate(e)} className={small}>Activar</button>}
              </div>
            </div>
            {editing === e.id && <EditForm e={e} ctx={ctx} onDone={() => setEditing(null)} />}
          </li>
        ))}
      </ul>
      {note}
    </Card>
  );
}

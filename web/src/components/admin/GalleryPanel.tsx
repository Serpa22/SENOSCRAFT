"use client";

import { useCallback, useEffect, useState } from "react";
import { MEDIA_BASE } from "@/lib/supabase";
import { CATEGORIES } from "../Gallery";
import { Card, type Ctx, danger, Field, input, small, useAction } from "./ui";

type Row = { id: string; kind: string; url: string; thumb_url: string | null; title: string | null; author: string | null; category: string | null; featured: boolean; approved: boolean; taken_at: string | null };
const HOSTS: [RegExp, string][] = [[/(^|\.)youtube\.com$|^youtu\.be$/, "youtube"], [/(^|\.)twitch\.tv$/, "twitch"], [/(^|\.)tiktok\.com$/, "tiktok"]];

/** Reduce la foto en el propio navegador (y de paso le quita los metadatos: ubicación, cámara, fecha). */
async function shrink(file: File, max: number, quality: number): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error("no se pudo convertir la imagen"))), "image/webp", quality));
}

export function GalleryPanel({ db, edition }: Ctx) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [meta, setMeta] = useState({ title: "", author: "", category: "" });
  const [link, setLink] = useState("");
  const [progress, setProgress] = useState<string | null>(null);
  const { busy, run, note } = useAction();

  const load = useCallback(async () => {
    const { data } = await db.from("media").select("id, kind, url, thumb_url, title, author, category, featured, approved, taken_at")
      .eq("edition_id", edition.id).order("created_at", { ascending: false });
    setRows((data ?? []) as Row[]);
  }, [db, edition.id]);
  useEffect(() => { queueMicrotask(load); }, [load]);

  const common = () => ({ edition_id: edition.id, title: meta.title.trim() || null, author: meta.author.trim() || null, category: meta.category || null, approved: true });

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = [...files].slice(0, 20);
    const ok = await run(async () => {
      for (const [i, f] of list.entries()) {
        setProgress(`Subiendo ${i + 1} de ${list.length}…`);
        const id = crypto.randomUUID();
        const [big, thumb] = await Promise.all([shrink(f, 2400, 0.86), shrink(f, 720, 0.8)]);
        const path = `${edition.slug}/${id}.webp`, tpath = `${edition.slug}/${id}-m.webp`;
        const opts = { contentType: "image/webp", cacheControl: "31536000" };
        const a = await db.storage.from("media").upload(path, big, opts);
        if (a.error) return a;
        const b = await db.storage.from("media").upload(tpath, thumb, opts);
        if (b.error) return b;
        const r = await db.from("media").insert({ ...common(), kind: "photo", url: MEDIA_BASE + path, thumb_url: MEDIA_BASE + tpath, taken_at: new Date(f.lastModified || Date.now()).toISOString() });
        if (r.error) return r;
      }
      return { error: null };
    }, list.length === 1 ? "Foto subida y publicada." : `${list.length} fotos subidas y publicadas.`);
    setProgress(null);
    if (ok) setMeta((m) => ({ ...m, title: "" }));
    load();
  };

  const addLink = async (e: React.FormEvent) => {
    e.preventDefault();
    let host = "";
    try { const u = new URL(link.trim()); if (u.protocol === "https:") host = u.hostname.replace(/^www\./, ""); } catch { /* se avisa abajo */ }
    const kind = HOSTS.find(([re]) => re.test(host))?.[1];
    const ok = await run(async () => kind
      ? db.from("media").insert({ ...common(), kind, url: link.trim(), taken_at: new Date().toISOString() })
      : { error: { message: "solo se admiten enlaces https de YouTube, Twitch o TikTok" } }, "Vídeo añadido.");
    if (ok) { setLink(""); load(); }
  };

  const patch = async (r: Row, p: Partial<Row>) => { if (await run(() => db.from("media").update(p).eq("id", r.id))) load(); };
  const remove = async (r: Row) => {
    if (!window.confirm("¿Borrar de la galería? No se puede deshacer.")) return;
    const ok = await run(async () => {
      if (r.kind === "photo") {
        const files = [r.url, r.thumb_url].filter((u): u is string => !!u && u.startsWith(MEDIA_BASE)).map((u) => u.slice(MEDIA_BASE.length));
        if (files.length) await db.storage.from("media").remove(files);
      }
      return db.from("media").delete().eq("id", r.id);
    }, "Borrado.");
    if (ok) load();
  };

  return (
    <>
      <Card title={`Añadir a la galería de ${edition.name}`}>
        <p className="text-text-2">
          Antes de subir una captura, mira que no salga <strong className="text-hueso">el chat, coordenadas (F3) ni nombres reales</strong>.
          Las fotos se reducen solas y se les quitan los datos ocultos (fecha, dispositivo, ubicación).
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Field label="Título" hint="Opcional."><input maxLength={80} value={meta.title} onChange={(e) => setMeta({ ...meta, title: e.target.value })} className={input} /></Field>
          <Field label="Autor" hint="El nick, no el nombre real."><input maxLength={32} value={meta.author} onChange={(e) => setMeta({ ...meta, author: e.target.value })} className={input} /></Field>
          <Field label="Tipo">
            <select value={meta.category} onChange={(e) => setMeta({ ...meta, category: e.target.value })} className={input}>
              <option value="">Sin clasificar</option>
              {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <label className={`flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1 border-2 border-dashed border-line-hi bg-abismo p-4 text-center transition-colors hover:border-accent ${busy ? "pointer-events-none opacity-50" : ""}`}>
            <span className="font-display font-extrabold uppercase text-hueso">{progress ?? "Subir fotos"}</span>
            <span className="text-sm text-text-3">JPG, PNG o WebP. Hasta 20 de una vez.</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" disabled={busy} onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
          </label>
          <form onSubmit={addLink} className="flex flex-col justify-between gap-3 border border-line bg-abismo p-4">
            <Field label="O enlazar un vídeo" hint="YouTube, Twitch o TikTok. Se abre en su web, aquí no se incrusta nada.">
              <input type="url" required value={link} onChange={(e) => setLink(e.target.value)} className={input} placeholder="https://…" />
            </Field>
            <button disabled={busy} className={`${small} self-start`}>Añadir vídeo</button>
          </form>
        </div>
        {note}
      </Card>
      <Card title="Lo que hay colgado" aside={<span className="hud !text-xs">{rows?.length ?? 0} elementos</span>}>
        {rows === null ? <p className="text-text-3">Cargando…</p> : rows.length === 0 ? <p className="text-text-2">Nada todavía.</p> : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((r) => (
              <li key={r.id} className={`border bg-abismo ${r.approved ? "border-line" : "border-antorcha/60"}`}>
                <div className="relative aspect-video bg-surface">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {r.kind === "photo" ? <img src={r.thumb_url ?? r.url} alt="" loading="lazy" className="h-full w-full object-cover" />
                    : <p className="grid h-full place-items-center break-all p-3 text-center font-mono text-xs text-text-2">▶ {r.kind} · {r.url}</p>}
                  {!r.approved && <span className="hud absolute left-2 top-2 bg-antorcha px-2 py-1 !text-[0.6875rem] !text-abismo">Oculta</span>}
                </div>
                <div className="space-y-2 p-3">
                  <input aria-label="Título" defaultValue={r.title ?? ""} placeholder="Sin título" maxLength={80} className={`${input} !min-h-10`}
                    onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== r.title) patch(r, { title: v }); }} />
                  <select aria-label="Tipo" value={r.category ?? ""} onChange={(e) => patch(r, { category: e.target.value || null })} className={`${input} !min-h-10`}>
                    <option value="">Sin clasificar</option>
                    {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <div className="flex flex-wrap gap-1.5">
                    <button disabled={busy} onClick={() => patch(r, { approved: !r.approved })} className={small}>{r.approved ? "Ocultar" : "Publicar"}</button>
                    <button disabled={busy} onClick={() => patch(r, { featured: !r.featured })} aria-pressed={r.featured} className={`${small} aria-pressed:border-antorcha aria-pressed:text-antorcha`}>{r.featured ? "★ Destacada" : "☆ Destacar"}</button>
                    <button disabled={busy} onClick={() => remove(r)} className={danger}>Borrar</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

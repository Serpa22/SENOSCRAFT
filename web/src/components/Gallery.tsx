"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fmtDate } from "@/lib/hooks";
import { supabase } from "@/lib/supabase";
import { SectionTitle } from "./edition/Head";

export type Media = {
  id: string; kind: "photo" | "clip" | "youtube" | "twitch" | "tiktok"; url: string; thumb: string | null;
  title: string | null; author: string | null; category: string | null; takenAt: string | null; featured: boolean;
};

export const CATEGORIES: Record<string, string> = {
  construccion: "Construcciones", muerte_epica: "Muertes épicas", evento: "Eventos", meme: "Memes",
};
const VIDEO: Record<string, string> = { clip: "Vídeo", youtube: "YouTube", twitch: "Twitch", tiktok: "TikTok" };

/** Solo se enlazan direcciones https: nada de `javascript:` ni rarezas aunque alguien las cuele en la base de datos. */
export const safeUrl = (u: string) => (/^https:\/\//i.test(u) ? u : "#");

function useMedia(editionId: string | null) {
  const [rows, setRows] = useState<Media[] | null>(null);
  useEffect(() => {
    const db = supabase();
    if (!db || !editionId) return;
    let off = false;
    db.from("media").select("id, kind, url, thumb_url, title, author, category, taken_at, featured")
      .eq("edition_id", editionId).eq("approved", true)
      .order("featured", { ascending: false }).order("sort").order("taken_at", { ascending: false, nullsFirst: false }).limit(200)
      .then(({ data }) => {
        if (off) return;
        setRows((data ?? []).map((r) => ({
          id: r.id, kind: r.kind, url: r.url, thumb: r.thumb_url, title: r.title, author: r.author,
          category: r.category, takenAt: r.taken_at, featured: r.featured,
        })));
      });
    return () => { off = true; };
  }, [editionId]);
  return editionId ? rows : [];
}

function Lightbox({ items, index, onIndex, onClose }: { items: Media[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const m = items[index];
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const go = useCallback((step: number) => onIndex((index + step + items.length) % items.length), [index, items.length, onIndex]);
  return (
    <dialog
      ref={ref} onClose={onClose} data-lenis-prevent aria-label={m.title ?? "Foto de la galería"}
      onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
      onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); }}
      className="m-auto max-h-[100dvh] w-full max-w-[min(1200px,100vw)] bg-transparent p-3 text-hueso backdrop:bg-black/90 sm:p-6"
    >
      <figure className="flex max-h-[calc(100dvh-3rem)] flex-col">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={m.url} alt={m.title ?? "Captura del servidor"} className="mx-auto min-h-0 max-w-full flex-1 object-contain" />
        <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            {m.title && <p className="font-display text-base font-extrabold uppercase">{m.title}</p>}
            <p className="hud mt-1 !text-xs">
              {[m.author && `Foto de ${m.author}`, m.takenAt && fmtDate(m.takenAt), m.category && CATEGORIES[m.category]].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="flex gap-1">
            {items.length > 1 && (
              <>
                <button onClick={() => go(-1)} aria-label="Foto anterior" className="grid h-11 w-11 place-items-center border border-line-hi font-mono hover:border-accent hover:text-accent">←</button>
                <button onClick={() => go(1)} aria-label="Foto siguiente" className="grid h-11 w-11 place-items-center border border-line-hi font-mono hover:border-accent hover:text-accent">→</button>
              </>
            )}
            <button onClick={() => ref.current?.close()} className="hud grid h-11 place-items-center border border-line-hi px-4 !text-xs text-hueso hover:border-accent hover:text-accent">Cerrar</button>
          </div>
        </figcaption>
      </figure>
    </dialog>
  );
}

/** Galería de una edición: fotos (se abren a pantalla completa) y enlaces a vídeos. Solo lo que un admin ha aprobado. */
export function Gallery({ editionId, id = "galeria", emptyText }: { editionId: string | null; id?: string; emptyText?: string }) {
  const media = useMedia(editionId);
  const [cat, setCat] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const cats = useMemo(() => [...new Set((media ?? []).map((m) => m.category).filter((c): c is string => !!c))], [media]);
  const list = useMemo(() => (media ?? []).filter((m) => !cat || m.category === cat), [media, cat]);
  const photos = useMemo(() => list.filter((m) => m.kind === "photo"), [list]);
  const openIndex = photos.findIndex((p) => p.id === open);

  return (
    <section id={id} data-section className="section-y border-t border-line">
      <div className="container-x">
        <SectionTitle kicker="Capturas y vídeos" lead="Lo que merece recordarse. Las eligen los admins.">
          La <span className="text-accent">galería</span>
        </SectionTitle>

        {media === null ? (
          <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-3" aria-label="Cargando la galería">
            {[0, 1, 2].map((i) => <div key={i} className="aspect-video animate-pulse border border-line bg-surface" />)}
          </div>
        ) : media.length === 0 ? (
          <p className="chamfer mt-10 border border-line bg-surface p-8 text-center text-lg text-text-2">
            {emptyText ?? <>Todavía no hay nada colgado. <span className="text-hueso">Las primeras capturas están al caer.</span></>}
          </p>
        ) : (
          <>
            {cats.length > 1 && (
              <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo">
                {[null, ...cats].map((c) => (
                  <button
                    key={c ?? "todo"} onClick={() => setCat(c)} aria-pressed={cat === c}
                    className="hud min-h-11 border border-line px-4 !text-xs transition-colors hover:text-hueso aria-pressed:border-accent aria-pressed:text-accent"
                  >
                    {c ? CATEGORIES[c] ?? c : "Todo"}
                  </button>
                ))}
              </div>
            )}
            <ul className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3">
              {list.map((m) => {
                const label = m.title ?? (m.kind === "photo" ? "Captura del servidor" : `Vídeo en ${VIDEO[m.kind]}`);
                const inner = (
                  <>
                    {m.thumb || m.kind === "photo" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.thumb ?? m.url} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" />
                    ) : (
                      <span aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,var(--accent-dim),transparent_70%)]" />
                    )}
                    {m.kind !== "photo" && (
                      <span className="absolute inset-0 grid place-items-center bg-black/35">
                        <span className="hud border border-hueso bg-abismo/80 px-3 py-2 !text-xs text-hueso">▶ {VIDEO[m.kind]}</span>
                      </span>
                    )}
                    {(m.title || m.featured) && (
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-3 pt-8 text-left">
                        {m.featured && <span className="hud block !text-[0.6875rem] text-antorcha">Destacada</span>}
                        {m.title && <span className="block truncate font-display text-sm font-extrabold uppercase text-hueso">{m.title}</span>}
                      </span>
                    )}
                  </>
                );
                const cls = `group relative block aspect-video w-full overflow-hidden border border-line bg-surface outline-none transition-colors hover:border-accent focus-visible:border-accent`;
                return (
                  <li key={m.id} className={m.featured ? "col-span-2 md:row-span-2" : ""}>
                    {m.kind === "photo" ? (
                      <button onClick={() => setOpen(m.id)} aria-label={`Ampliar: ${label}`} className={cls}>{inner}</button>
                    ) : (
                      <a href={safeUrl(m.url)} target="_blank" rel="noopener noreferrer" aria-label={`${label} (se abre en otra pestaña)`} className={cls}>{inner}</a>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
      {openIndex >= 0 && (
        <Lightbox items={photos} index={openIndex} onIndex={(i) => setOpen(photos[i].id)} onClose={() => setOpen(null)} />
      )}
    </section>
  );
}

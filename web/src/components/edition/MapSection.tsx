"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { editionDay, fmtDate } from "@/lib/hooks";
import { supabase } from "@/lib/supabase";
import { TiltIn } from "../TiltIn";
import { useStore } from "../store";
import { SectionTitle } from "./Head";

type Snap = { day: string; src: string; width: number; height: number; originX: number; originZ: number; bpp: number };
type Zone = { id: string; name: string; at: number; x: number; z: number; revived: boolean };
type Tile = { rx: number; rz: number; src: string };
type View = { k: number; x: number; y: number };
const REGION = 512;

const flat = (u?: string) => (u ?? "").replaceAll("-", "").toLowerCase();

/** Mapa inventado para la demostración: ruido suave pintado con la misma idea de colores planos. */
function demoMap(): Snap {
  const W = 320, H = 200;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const rnd = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = rnd(xi, yi), b = rnd(xi + 1, yi), d = rnd(xi, yi + 1), e = rnd(xi + 1, yi + 1);
    return a + (b - a) * sx + (d - a) * sy + (a - b - d + e) * sx * sy;
  };
  const h = (x: number, y: number) => noise(x / 46, y / 46) * 0.6 + noise(x / 17, y / 17) * 0.28 + noise(x / 6, y / 6) * 0.12;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = h(x, y), up = h(x - 1, y - 1);
    const base = v < 0.36 ? [37, 75, 122] : v < 0.43 ? [58, 110, 165] : v < 0.46 ? [217, 207, 156] : v < 0.6 ? [93, 143, 63]
      : v < 0.7 ? [61, 107, 51] : v < 0.78 ? [125, 125, 125] : [241, 244, 246];
    const f = v < 0.43 ? 1 : v > up + 0.004 ? 1.13 : v < up - 0.004 ? 0.8 : 1;
    g.fillStyle = `rgb(${base.map((n) => Math.min(255, Math.round(n * f))).join(",")})`;
    g.fillRect(x, y, 1, 1);
  }
  return { day: "", src: c.toDataURL(), width: W, height: H, originX: -640, originZ: -400, bpp: 4 };
}

function useMapData() {
  const { mode, editionId, players } = useStore();
  const [snaps, setSnaps] = useState<Snap[] | null>(null);
  const [zones, setZones] = useState<Zone[]>([]);
  const [tiles, setTiles] = useState<Tile[]>([]);

  useEffect(() => {
    if (mode !== "live") {
      const m = demoMap();
      const dead = players.filter((p) => !p.alive);
      queueMicrotask(() => {
        setSnaps([m]);
        setZones(dead.slice(0, 5).map((p, i) => ({
          id: `d${i}`, name: p.name, at: p.diedAt ? Date.parse(p.diedAt) : 0, revived: false,
          x: m.originX + (60 + ((i * 97) % 200)) * m.bpp, z: m.originZ + (50 + ((i * 61) % 110)) * m.bpp,
        })));
      });
      return;
    }
    const db = supabase();
    if (!db || !editionId) return;
    let off = false;
    const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/maps/`;
    db.from("map_snapshots").select("day, image_path, width, height, origin_x, origin_z, blocks_per_px")
      .eq("edition_id", editionId).eq("dimension", "overworld").order("day")
      .then(({ data }) => {
        if (off) return;
        setSnaps((data ?? []).filter((r) => r.width && r.height && r.origin_x !== null).map((r) => ({
          day: r.day, src: base + r.image_path, width: r.width, height: r.height,
          originX: r.origin_x, originZ: r.origin_z, bpp: r.blocks_per_px,
        })));
      });
    // Teselas a tamaño real: de cada región, la versión publicada más reciente.
    db.from("map_tiles").select("rx, rz, day, path").eq("edition_id", editionId).eq("dimension", "overworld")
      .order("day", { ascending: false }).limit(1000)
      .then(({ data }) => {
        if (off || !data) return;
        const seen = new Set<string>();
        setTiles(data.filter((t) => !seen.has(`${t.rx},${t.rz}`) && seen.add(`${t.rx},${t.rz}`)).map((t) => ({ rx: t.rx, rz: t.rz, src: base + t.path })));
      });
    db.rpc("death_zones", { p_edition: editionId }).then(({ data }) => {
      if (off || !data) return;
      const names = new Map(players.map((p) => [flat(p.uuid), p.name]));
      setZones((data as { death_id: number; player_id: string; died_at: string; dimension: string; zone_x: number; zone_z: number; revived: boolean }[])
        .filter((z) => z.dimension === "overworld" && names.has(flat(z.player_id)))
        .map((z) => ({ id: String(z.death_id), name: names.get(flat(z.player_id))!, at: Date.parse(z.died_at), x: z.zone_x, z: z.zone_z, revived: z.revived })));
    });
    return () => { off = true; };
    // La lista de jugadores solo hace falta para poner nombre a las zonas: no se vuelve a pedir con cada latido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, editionId, players.length]);

  return { snaps, zones, tiles };
}

function Ctl({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} title={label}
      className="grid h-11 w-11 place-items-center border border-line-hi bg-abismo/90 font-mono text-lg text-hueso transition-colors hover:border-accent hover:text-accent">
      {children}
    </button>
  );
}

function Viewer({ snap, zones, showZones, tiles }: { snap: Snap; zones: Zone[]; showZones: boolean; tiles: Tile[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [picked, setPicked] = useState<string | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const images = useRef(new Map<string, HTMLImageElement>());
  const [loaded, setLoaded] = useState(0);
  // Con teselas se puede acercar hasta ver cada bloque enorme; sin ellas (demo, días antiguos) solo hasta donde da la imagen.
  const maxK = tiles.length ? snap.bpp * 28 : snap.bpp * 10;

  /** Imagen lista para pintar, o null mientras baja. Se guardan las últimas usadas y se sueltan las más viejas. */
  const image = useCallback((src: string) => {
    const m = images.current;
    let im = m.get(src);
    if (im) { m.delete(src); m.set(src, im); }
    else {
      im = new Image();
      im.decoding = "async";
      im.onload = () => setLoaded((n) => n + 1);
      im.src = src;
      m.set(src, im);
      if (m.size > 90) {
        const [key, old] = m.entries().next().value!;
        old.onload = null; old.src = ""; m.delete(key);
      }
    }
    return im.complete && im.naturalWidth ? im : null;
  }, []);

  const fit = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const k = Math.min(el.clientWidth / snap.width, el.clientHeight / snap.height);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    setView({ k, x: (el.clientWidth - snap.width * k) / 2, y: (el.clientHeight - snap.height * k) / 2 });
  }, [snap.width, snap.height]);

  // Al cambiar de día se conserva el encuadre si el mapa mide lo mismo; si no, se vuelve a encajar.
  const dims = `${snap.width}x${snap.height}`;
  useEffect(() => {
    fit();
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [dims, fit]);

  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    const el = box.current;
    if (!el) return;
    setView((v) => {
      if (!v) return v;
      const min = Math.min(el.clientWidth / snap.width, el.clientHeight / snap.height) * 0.8;
      const k = Math.min(maxK, Math.max(min, v.k * factor));
      const px = cx ?? el.clientWidth / 2, py = cy ?? el.clientHeight / 2;
      return { k, x: px - ((px - v.x) / v.k) * k, y: py - ((py - v.y) / v.k) * k };
    });
  }, [snap.width, snap.height, maxK]);

  // Con el puntero dentro del mapa, la rueda acerca y aleja y la página no se mueve (hace falta un oyente no pasivo).
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0022), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const onDown = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved.current = false;
    box.current?.setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const pts = pointers.current;
    if (pts.size === 1) {
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) moved.current = true;
      setView((v) => v && { ...v, x: v.x + dx, y: v.y + dy });
    } else if (pts.size === 2) {
      const other = [...pts.entries()].find(([id]) => id !== e.pointerId)![1];
      const before = Math.hypot(prev.x - other.x, prev.y - other.y), after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      const r = box.current!.getBoundingClientRect();
      if (before > 0) zoomAt(after / before, (e.clientX + other.x) / 2 - r.left, (e.clientY + other.y) / 2 - r.top);
      moved.current = true;
    }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onUp = (e: React.PointerEvent) => { pointers.current.delete(e.pointerId); };
  const onKey = (e: React.KeyboardEvent) => {
    const step = 60;
    const pan: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (pan[e.key]) { e.preventDefault(); setView((v) => v && { ...v, x: v.x + pan[e.key][0], y: v.y + pan[e.key][1] }); }
    else if (e.key === "+" || e.key === "=") zoomAt(1.4);
    else if (e.key === "-") zoomAt(1 / 1.4);
    else if (e.key === "0") fit();
  };

  // Barra de escala: una distancia redonda que mida entre 60 y 160 px
  const bar = useMemo(() => {
    if (!view) return null;
    const pxPerBlock = view.k / snap.bpp;
    const blocks = [2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000].find((b) => b * pxPerBlock >= 60) ?? 5000;
    return { blocks, px: blocks * pxPerBlock };
  }, [view, snap.bpp]);

  // Teselas a tamaño real (1 píxel por bloque) de lo que se está viendo, primero las del centro.
  const pxPerBlock = view ? view.k / snap.bpp : 0;
  const shown = useMemo(() => {
    if (!view || !size.w || pxPerBlock < 0.3) return [];
    const x0 = snap.originX + (-view.x / view.k) * snap.bpp, x1 = snap.originX + ((size.w - view.x) / view.k) * snap.bpp;
    const z0 = snap.originZ + (-view.y / view.k) * snap.bpp, z1 = snap.originZ + ((size.h - view.y) / view.k) * snap.bpp;
    const cx = (x0 + x1) / 2 / REGION - 0.5, cz = (z0 + z1) / 2 / REGION - 0.5;
    return tiles
      .filter((t) => (t.rx + 1) * REGION > x0 && t.rx * REGION < x1 && (t.rz + 1) * REGION > z0 && t.rz * REGION < z1)
      .sort((p, q) => Math.hypot(p.rx - cx, p.rz - cz) - Math.hypot(q.rx - cx, q.rz - cz))
      .slice(0, 60);
  }, [view, size, tiles, pxPerBlock, snap.originX, snap.originZ, snap.bpp]);

  // Se pinta en un lienzo a la resolución real de la pantalla: así cada bloque sale con el borde limpio por mucho que se acerque.
  useEffect(() => {
    const cv = canvas.current;
    if (!cv || !view || !size.w) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const W = Math.round(size.w * dpr), H = Math.round(size.h * dpr);
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
    const g = cv.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, W, H);
    const ox = view.x * dpr, oy = view.y * dpr, K = view.k * dpr, s = K / snap.bpp; // s: píxeles reales por bloque
    g.imageSmoothingQuality = "high";
    // Fondo: la vista general. Hace de relleno mientras bajan las teselas, como en cualquier mapa por satélite.
    const base = image(snap.src);
    if (base) {
      g.imageSmoothingEnabled = tiles.length > 0 || K < 2;
      g.drawImage(base, ox, oy, snap.width * K, snap.height * K);
    }
    g.imageSmoothingEnabled = s < 2; // al reducir se suaviza; al ampliar, píxel exacto
    for (const t of shown) {
      const im = image(t.src);
      if (!im) continue;
      const x0 = Math.round(ox + (t.rx * REGION - snap.originX) * s), x1 = Math.round(ox + ((t.rx + 1) * REGION - snap.originX) * s);
      const y0 = Math.round(oy + (t.rz * REGION - snap.originZ) * s), y1 = Math.round(oy + ((t.rz + 1) * REGION - snap.originZ) * s);
      g.drawImage(im, x0, y0, x1 - x0, y1 - y0);
    }
    // Muy de cerca, una rejilla fina separa los bloques
    if (shown.length && s >= 14) {
      g.fillStyle = `rgba(0,0,0,${Math.min(0.2, (s - 14) / 120 + 0.06)})`;
      const line = Math.max(1, Math.round(dpr));
      const bx = Math.floor(snap.originX - ox / s), bz = Math.floor(snap.originZ - oy / s);
      for (let x = bx; ; x++) { const px = Math.round(ox + (x - snap.originX) * s); if (px > W) break; g.fillRect(px, 0, line, H); }
      for (let z = bz; ; z++) { const py = Math.round(oy + (z - snap.originZ) * s); if (py > H) break; g.fillRect(0, py, W, line); }
    }
  }, [view, size, snap, tiles.length, shown, image, loaded]);

  const sel = showZones ? zones.find((z) => z.id === picked) : undefined;

  return (
    <div className="relative">
      <div
        ref={box} tabIndex={0} role="application" data-lenis-prevent
        aria-label="Mapa del mundo visto desde arriba. Arrastra para moverte y usa la rueda para acercar; teclas de flecha para desplazarte, más y menos para acercar o alejar, cero para encajar."
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onKeyDown={onKey}
        onClick={() => { if (!moved.current) setPicked(null); }}
        className="chamfer relative h-[58vh] min-h-80 w-full cursor-grab touch-none select-none overflow-hidden border border-line bg-abismo outline-none focus-visible:border-accent active:cursor-grabbing"
      >
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(var(--line)_1px,transparent_1px),linear-gradient(90deg,var(--line)_1px,transparent_1px)] bg-[size:32px_32px] opacity-40" />
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />
        {view && showZones && zones.map((z) => {
          const left = view.x + ((z.x - snap.originX) / snap.bpp) * view.k, top = view.y + ((z.z - snap.originZ) / snap.bpp) * view.k;
          if (left < -40 || top < -40 || left > size.w + 40 || top > size.h + 40) return null;
          const open = picked === z.id;
          return (
            <div key={z.id} className="absolute" style={{ left, top, zIndex: open ? 2 : 1 }}>
              <span aria-hidden="true" className={`pointer-events-none absolute -left-9 -top-9 h-[4.5rem] w-[4.5rem] rounded-full ${z.revived ? "bg-[radial-gradient(circle,rgba(226,59,255,.5),transparent_68%)]" : "bg-[radial-gradient(circle,rgba(255,45,66,.6),transparent_68%)]"}`} />
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); setPicked(open ? null : z.id); }}
                aria-expanded={open} aria-label={`Zona donde cayó ${z.name}`}
                className="absolute -left-[22px] -top-[22px] grid h-11 w-11 place-items-center"
              >
                <span className={`block h-3.5 w-3.5 rotate-45 border-2 border-abismo ${z.revived ? "bg-accent" : "bg-sangre"}`} />
              </button>
            </div>
          );
        })}
        {/* Norte y escala */}
        <div aria-hidden="true" className="pointer-events-none absolute left-3 top-3 grid h-10 w-10 place-items-center border border-line-hi bg-abismo/80 font-pixel text-sm font-bold text-hueso">N<span className="absolute -top-1 text-accent">▲</span></div>
        {sel && (
          <div role="status" className="pointer-events-none absolute bottom-3 right-3 max-w-[60%] border border-line-hi bg-elevated px-3 py-2 shadow-xl">
            <p className="truncate font-display text-sm font-extrabold uppercase text-hueso">{sel.name}</p>
            <p className="hud mt-1 !text-[0.6875rem]">
              {sel.revived ? "Cayó por aquí y volvió" : "Cayó por esta zona"}{sel.at ? ` · ${fmtDate(sel.at)}` : ""}
            </p>
          </div>
        )}
        {bar && (
          <div aria-hidden="true" className="pointer-events-none absolute bottom-3 left-3 bg-abismo/80 px-2 py-1.5">
            <div className="h-1.5 border-x-2 border-b-2 border-hueso" style={{ width: bar.px }} />
            <p className="hud mt-1 !text-[0.6875rem] text-hueso">{bar.blocks} bloques</p>
          </div>
        )}
      </div>
      <div className="absolute right-3 top-3 flex flex-col gap-1">
        <Ctl label="Acercar" onClick={() => zoomAt(1.5)}>+</Ctl>
        <Ctl label="Alejar" onClick={() => zoomAt(1 / 1.5)}>−</Ctl>
        <Ctl label="Ver el mapa entero" onClick={() => fit()}>⤢</Ctl>
      </div>
    </div>
  );
}

export function MapSection() {
  const { mode, editionStart } = useStore();
  const { snaps, zones, tiles } = useMapData();
  const [index, setIndex] = useState<number | null>(null);
  const [showZones, setShowZones] = useState(true);
  const live = mode === "live";
  const i = snaps?.length ? Math.min(index ?? snaps.length - 1, snaps.length - 1) : 0;
  const snap = snaps?.[i];
  // En cada día solo se ven las caídas que ya habían ocurrido
  const dayEnd = snap?.day ? Date.parse(snap.day + "T23:59:59Z") : Infinity;
  const visible = zones.filter((z) => !z.at || z.at <= dayEnd);

  return (
    <section id="mapa" data-section className="section-y border-t border-line">
      <div className="container-x">
        <SectionTitle kicker="El mundo, visto desde arriba">
          El <span className="text-accent">mapa</span>
        </SectionTitle>
        <p className="mt-4 max-w-2xl text-text-2">
          Una captura al día de todo lo explorado. Se publica con un día de retraso y nunca enseña dónde está nadie:
          sirve para ver crecer el mundo, no para encontrar a alguien.
        </p>

        {snaps === null ? (
          <div className="chamfer mt-10 h-[58vh] min-h-80 animate-pulse border border-line bg-surface" aria-label="Cargando el mapa" />
        ) : !snap ? (
          <div className="chamfer mt-10 grid min-h-64 place-items-center border border-line bg-surface p-8 text-center">
            <div>
              <p className="h-display text-xl">Todavía no hay mapa publicado</p>
              <p className="mx-auto mt-3 max-w-md text-text-2">La primera captura aparece aquí un día después de hacerse. Vuelve mañana.</p>
            </div>
          </div>
        ) : (
          <div className="mt-10">
            <TiltIn from={30}><Viewer snap={snap} zones={visible} showZones={showZones} tiles={i === snaps.length - 1 ? tiles : []} /></TiltIn>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
              {snaps.length > 1 && (
                <div className="flex min-w-0 flex-1 basis-72 items-center gap-3">
                  <button onClick={() => setIndex(Math.max(0, i - 1))} disabled={i === 0} aria-label="Día anterior"
                    className="grid h-11 w-11 flex-none place-items-center border border-line-hi font-mono text-hueso hover:border-accent hover:text-accent disabled:opacity-30">←</button>
                  <input
                    type="range" min={0} max={snaps.length - 1} step={1} value={i} onChange={(e) => setIndex(Number(e.target.value))}
                    aria-label="Día del mapa" aria-valuetext={snap.day ? fmtDate(snap.day) : undefined}
                    className="h-11 min-w-0 flex-1 accent-[var(--accent)]"
                  />
                  <button onClick={() => setIndex(Math.min(snaps.length - 1, i + 1))} disabled={i === snaps.length - 1} aria-label="Día siguiente"
                    className="grid h-11 w-11 flex-none place-items-center border border-line-hi font-mono text-hueso hover:border-accent hover:text-accent disabled:opacity-30">→</button>
                </div>
              )}
              <p className="hud !text-xs text-hueso" aria-live="polite">
                {live && snap.day ? `Día ${editionDay(snap.day + "T12:00:00Z", editionStart)} · ${fmtDate(snap.day + "T12:00:00Z")}` : "Mapa de demostración"}
              </p>
              <label className="hud flex min-h-11 cursor-pointer items-center gap-2 !text-xs">
                <input type="checkbox" checked={showZones} onChange={(e) => setShowZones(e.target.checked)} className="h-4 w-4 accent-[var(--sangre)]" />
                Zonas de caída ({visible.length})
              </label>
            </div>
            <p className="mt-3 text-sm text-text-3">
              Las zonas de caída son aproximadas (celdas de 128 bloques) y aparecen cuando ha pasado un día.
              <span className="hidden sm:inline"> Acerca con la rueda del ratón: verás el mundo bloque a bloque.</span>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

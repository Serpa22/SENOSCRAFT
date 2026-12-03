"use client";

import { useEffect, useRef, useState } from "react";
import voxels from "@/lib/logo-voxels.json";

type V = { x: number; y: number; c: string; sx: number; sy: number; delay: number; vx: number; vy: number; rot: number };

/**
 * Intro de carga: latido → el logo se monta bloque a bloque → estalla en partículas y revela el hero.
 * Solo en la primera visita de la sesión; se puede saltar. Con prefers-reduced-motion no se muestra.
 */
export function Intro() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [done, setDone] = useState(false);
  const finish = useRef<() => void>(() => {});

  useEffect(() => {
    const root = document.documentElement;
    if (root.classList.contains("intro-seen")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza con el reloj/DOM del cliente
      setDone(true);
      return;
    }
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = 0, H = 0, cell = 0, ox = 0, oy = 0;
    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cell = Math.floor(Math.min((W * 0.82) / voxels.w, (H * 0.6) / voxels.h));
      ox = (W - cell * voxels.w) / 2;
      oy = (H - cell * voxels.h) / 2;
    };
    resize();
    window.addEventListener("resize", resize);

    const cx = voxels.w / 2, cy = voxels.h / 2;
    const vs: V[] = (voxels.px as number[][]).map(([x, y, c]) => {
      const a = Math.atan2(y - cy, x - cx) + (Math.random() - 0.5) * 0.9;
      const sp = 0.6 + Math.random() * 1.6;
      return {
        x, y,
        c: `#${c.toString(16).padStart(6, "0")}`,
        sx: x + (Math.random() - 0.5) * 30,
        sy: y - 40 - Math.random() * 40,
        // Se monta de abajo arriba, como si se apilaran bloques
        delay: ((voxels.h - y) / voxels.h) * 0.75 + Math.random() * 0.25,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: (Math.random() - 0.5) * 6,
      };
    });

    const T_BEAT = 1.0, T_BUILD = 1.5, T_HOLD = 0.45, T_BOOM = 0.9;
    const total = T_BEAT + T_BUILD + T_HOLD + T_BOOM;
    const ease = (t: number) => 1 - Math.pow(1 - t, 4);
    let raf = 0;
    let start = performance.now();
    let closed = false;

    const close = () => {
      if (closed) return;
      closed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      try { sessionStorage.setItem("senos-intro", "1"); } catch {}
      root.classList.add("intro-seen");
      document.body.style.overflow = "";
      setDone(true);
    };
    finish.current = close;
    document.body.style.overflow = "hidden";

    const frame = (nowMs: number) => {
      const t = (nowMs - start) / 1000;
      ctx.clearRect(0, 0, W, H);
      const boom = t - (T_BEAT + T_BUILD + T_HOLD);
      // Fondo negro que se desvanece con la explosión
      const bgA = boom > 0 ? Math.max(0, 1 - boom / (T_BOOM * 0.8)) : 1;
      ctx.fillStyle = `rgba(7,6,11,${bgA})`;
      ctx.fillRect(0, 0, W, H);

      if (t < T_BEAT) {
        // Latido doble
        for (const b of [0.15, 0.5]) {
          const k = (t - b) / 0.45;
          if (k > 0 && k < 1) {
            ctx.beginPath();
            ctx.arc(W / 2, H / 2, 20 + k * Math.min(W, H) * 0.3, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(226,59,255,${(1 - k) * 0.8})`;
            ctx.lineWidth = 3 * (1 - k) + 1;
            ctx.stroke();
          }
        }
        ctx.fillStyle = "#e23bff";
        const s = 6 + Math.max(0, Math.sin(t * Math.PI * 4)) * 5;
        ctx.fillRect(W / 2 - s / 2, H / 2 - s / 2, s, s);
      } else {
        const tb = t - T_BEAT;
        for (const v of vs) {
          let px: number, py: number, a = 1, size = cell;
          if (boom <= 0) {
            const k = Math.min(1, Math.max(0, (tb - v.delay * (T_BUILD - 0.45)) / 0.45));
            if (k <= 0) continue;
            const e = ease(k);
            px = v.sx + (v.x - v.sx) * e;
            py = v.sy + (v.y - v.sy) * e;
            a = Math.min(1, k * 3);
          } else {
            const k = boom / T_BOOM;
            const d = ease(k) * 46;
            px = v.x + v.vx * d;
            py = v.y + v.vy * d + k * k * 10;
            a = 1 - k;
            size = cell * (1 - k * 0.5);
          }
          ctx.globalAlpha = a;
          ctx.fillStyle = v.c;
          ctx.fillRect(ox + px * cell, oy + py * cell, size + 0.6, size + 0.6);
        }
        ctx.globalAlpha = 1;
        if (boom > 0 && boom < 0.18) {
          ctx.fillStyle = `rgba(255,220,255,${(1 - boom / 0.18) * 0.55})`;
          ctx.fillRect(0, 0, W, H);
        }
      }
      if (t >= total) return close();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame((n) => { start = n; frame(n); });
    return close;
  }, []);

  if (done) return null;
  return (
    <div id="intro" className="fixed inset-0 z-[100]" role="dialog" aria-label="Intro de SENOS">
      <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      <button
        onClick={() => finish.current()}
        className="hud absolute bottom-6 right-6 min-h-11 border border-line-hi bg-abismo/70 px-4 text-hueso hover:border-accent active:scale-95"
      >
        Saltar intro
      </button>
    </div>
  );
}

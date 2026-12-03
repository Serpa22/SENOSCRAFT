"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar, skinUrl } from "./Avatar";

type Props = { name: string; uuid?: string; dead?: boolean; pose?: "idle" | "walk" | "wave"; className?: string };

/**
 * Skin del jugador en 3D (skinview3d, cargado solo cuando entra en pantalla).
 * Sin UUID, sin skin o con «menos movimiento» activado, se queda en el retrato plano.
 */
export function Skin3D({ name, uuid, dead = false, pose = "idle", className = "" }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!uuid || !el || !canvas.current) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let viewer: import("skinview3d").SkinViewer | null = null;
    let off = false;

    const io = new IntersectionObserver(async ([entry]) => {
      if (viewer) { viewer.renderPaused = !entry.isIntersecting; return; }
      if (!entry.isIntersecting) return;
      const sv = await import("skinview3d");
      if (off || viewer) return;
      const v = new sv.SkinViewer({ canvas: canvas.current!, width: el.clientWidth, height: el.clientHeight, zoom: 0.82, fov: 42 });
      viewer = v;
      v.controls.enableZoom = false;
      v.controls.enablePan = false;
      v.autoRotate = !reduce;
      v.autoRotateSpeed = 0.6;
      v.globalLight.intensity = 2.6;
      v.cameraLight.intensity = 1.2;
      if (!reduce) {
        v.animation = pose === "walk" ? new sv.WalkingAnimation() : pose === "wave" ? new sv.WaveAnimation() : new sv.IdleAnimation();
        if (pose === "walk") v.animation.speed = 0.6;
      }
      try {
        await v.loadSkin(skinUrl(uuid));
        if (!off) setReady(true);
      } catch { /* sin skin: se queda el retrato */ }
    }, { rootMargin: "200px" });
    io.observe(el);

    const ro = new ResizeObserver(() => viewer?.setSize(el.clientWidth, el.clientHeight));
    ro.observe(el);
    return () => { off = true; io.disconnect(); ro.disconnect(); viewer?.dispose(); };
  }, [uuid, pose]);

  return (
    <div ref={box} className={`relative ${className}`}>
      {uuid && (
        <canvas
          ref={canvas}
          role="img"
          aria-label={`Skin de ${name} en 3D`}
          className={`absolute inset-0 h-full w-full cursor-grab transition-opacity duration-700 active:cursor-grabbing ${ready ? "opacity-100" : "opacity-0"} ${dead ? "grayscale brightness-[.6]" : ""}`}
        />
      )}
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Avatar name={name} uuid={uuid} dead={dead} className="aspect-square w-1/2 max-w-40" />
        </div>
      )}
    </div>
  );
}

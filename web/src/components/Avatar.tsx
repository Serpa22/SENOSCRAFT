"use client";

import { useEffect, useRef, useState } from "react";
import { hash } from "@/lib/demo";

const SKIN = ["#F2C9A0", "#E0AC69", "#C68642", "#8D5524", "#F7D7B5"];
const HAIR = ["#2B1B12", "#5A3A1E", "#111118", "#B8651B", "#D9C26A", "#7A2BE2", "#3B6FE0"];
const EYES = ["#3B6FE0", "#3FA34D", "#6B4423", "#8B2BE2", "#1F1F2B"];
const SHIRT = ["#E23BFF", "#3B6FE0", "#FFB547", "#4DFF9A", "#FF4FD8", "#5FE1FF", "#EDE6DA"];

export const skinUrl = (uuid: string) => `/api/skin/${uuid.replaceAll("-", "")}`;

// Una sola descarga por skin aunque haya muchos retratos en pantalla.
const cache = new Map<string, Promise<HTMLImageElement | null>>();
function loadSkin(uuid: string): Promise<HTMLImageElement | null> {
  let p = cache.get(uuid);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = skinUrl(uuid);
    });
    cache.set(uuid, p);
  }
  return p;
}

type Props = { name: string; uuid?: string; className?: string; dead?: boolean };

/**
 * Retrato de un jugador. Con UUID, la cara de su skin real (recortada del archivo de skin).
 * Sin skin disponible, un retrato pixelado propio generado a partir del nombre.
 */
export function Avatar({ name, uuid, className = "", dead = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [real, setReal] = useState(false);
  const tone = dead ? "grayscale brightness-[.55] contrast-125" : "";

  useEffect(() => {
    if (!uuid) return;
    let off = false;
    loadSkin(uuid).then((img) => {
      const ctx = canvas.current?.getContext("2d");
      if (off || !img || !ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 8, 8);
      ctx.drawImage(img, 8, 8, 8, 8, 0, 0, 8, 8);   // cara
      ctx.drawImage(img, 40, 8, 8, 8, 0, 0, 8, 8);  // capa del gorro
      setReal(true);
    });
    return () => { off = true; };
  }, [uuid]);

  const label = `Retrato de ${name}`;
  return (
    <>
      {uuid && (
        <canvas
          ref={canvas} width={8} height={8} role="img" aria-label={label}
          className={`${className} ${tone} [image-rendering:pixelated] ${real ? "" : "hidden"}`}
        />
      )}
      {!real && <Generated name={name} className={`${className} ${tone}`} label={label} />}
    </>
  );
}

function Generated({ name, className, label }: { name: string; className: string; label: string }) {
  const h = hash(name);
  const skin = SKIN[h % SKIN.length];
  const hair = HAIR[(h >>> 4) % HAIR.length];
  const eye = EYES[(h >>> 9) % EYES.length];
  const shirt = SHIRT[(h >>> 13) % SHIRT.length];
  const fringe = (h >>> 17) % 3;
  const px: [number, number, string][] = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      let c = skin;
      if (y < 2) c = hair;
      if (y === 2 && (x === 0 || x === 7 || (fringe === 1 && x < 3) || (fringe === 2 && x > 4))) c = hair;
      if (y === 3 && (x === 0 || x === 7) && fringe !== 0) c = hair;
      if (y === 4 && (x === 1 || x === 6)) c = "#FFFFFF";
      if (y === 4 && (x === 2 || x === 5)) c = eye;
      if (y === 6 && x >= 3 && x <= 4) c = "#5B2B2B";
      if (y === 7) c = shirt;
      px.push([x, y, c]);
    }
  }
  return (
    <svg viewBox="0 0 8 8" shapeRendering="crispEdges" className={className} role="img" aria-label={label}>
      {px.map(([x, y, c]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={c} />
      ))}
      <rect x={0} y={5} width={8} height={3} fill="#000" opacity={0.12} />
    </svg>
  );
}

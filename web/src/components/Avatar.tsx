import { hash } from "@/lib/demo";

const SKIN = ["#F2C9A0", "#E0A878", "#C68A5C", "#8D5A3B", "#F6D7B8", "#B5764A"];
const HAIR = ["#1B1420", "#3A2417", "#6B3F1D", "#C9A227", "#B32C6B", "#5A2BE2", "#D9D4CC", "#0E3B4A"];
const EYES = ["#E23BFF", "#39C6FF", "#4DFF9A", "#FFB547", "#FFFFFF"];
const SHIRT = ["#8B2BE2", "#E23BFF", "#2A2533", "#39C6FF", "#FFB547", "#C2185B", "#3E8E5A"];

/**
 * Retrato pixelado 8×8 generado a partir del nombre. Es original (no usa texturas del juego).
 * En la Fase 2 se sustituye por la skin real de cada jugador.
 */
export function Avatar({ name, className = "", dead = false }: { name: string; className?: string; dead?: boolean }) {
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
    <svg
      viewBox="0 0 8 8"
      shapeRendering="crispEdges"
      className={`${className} ${dead ? "grayscale brightness-[.55] contrast-125" : ""}`}
      role="img"
      aria-label={`Retrato de ${name}`}
    >
      {px.map(([x, y, c]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={c} />
      ))}
      <rect x={0} y={5} width={8} height={3} fill="#000" opacity={0.12} />
    </svg>
  );
}

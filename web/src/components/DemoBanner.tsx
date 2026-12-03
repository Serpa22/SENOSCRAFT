"use client";

import { useStore } from "./store";

/** Aviso visible mientras la web enseña datos inventados (edición sin jugadores reales todavía). */
export function DemoBanner() {
  const { mode, serverLinked } = useStore();
  if (mode === "live" && serverLinked) return null;
  return (
    <p className="border-y border-line bg-elevated px-4 py-2 text-center font-mono text-xs text-text-2" role="status">
      {mode === "demo"
        ? "DATOS DE DEMOSTRACIÓN · Los jugadores y eventos son inventados hasta conectar el servidor real."
        : "SIN SEÑAL DEL SERVIDOR · Enseñamos lo último que sabemos. Volverá solo en cuanto se recupere el contacto."}
    </p>
  );
}

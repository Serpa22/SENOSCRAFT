"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

/** Ajustes públicos de la web (los cambian los admins desde el panel). */
export function usePublicSettings(): Record<string, unknown> {
  const [s, setS] = useState<Record<string, unknown>>({});
  useEffect(() => {
    let off = false;
    supabase()?.from("settings").select("key, value").in("key", ["banner", "server_address"])
      .then(({ data }) => { if (!off && data) setS(Object.fromEntries(data.map((r) => [r.key, r.value]))); });
    return () => { off = true; };
  }, []);
  return s;
}

/** Aviso de los admins, pegado abajo para no tapar la navegación. Se puede cerrar; vuelve a salir si cambia el texto. */
export function SiteBanner() {
  const { banner } = usePublicSettings();
  const [closed, setClosed] = useState<string | null>(null);
  if (typeof banner !== "string" || !banner.trim() || closed === banner) return null;
  return (
    <div role="status" className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-center gap-3 border-t border-accent/50 bg-accent-deep/95 px-4 py-2 text-sm font-medium text-hueso backdrop-blur">
      <p className="min-w-0 text-center">{banner}</p>
      <button onClick={() => setClosed(banner)} aria-label="Cerrar el aviso" className="grid h-11 w-11 flex-none place-items-center font-mono text-lg hover:text-abismo">×</button>
    </div>
  );
}

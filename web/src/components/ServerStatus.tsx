"use client";

import { usePublicSettings } from "./SiteBanner";
import { useStore } from "./store";

export function ServerStatus() {
  const { mode, serverLinked, online, alive, total } = useStore();
  const { server_address: address } = usePublicSettings();
  const rows = [
    ["Estado", mode === "demo" ? "Demostración" : serverLinked ? "En línea" : "Sin señal", mode === "live" && serverLinked ? "text-vivo" : "text-antorcha"],
    ["Conectados ahora", serverLinked ? String(online) : "—", "text-hueso"],
    ["Con vida", `${alive} de ${total}`, "text-accent"],
    ["Versión", "Java 26.3", "text-hueso"],
    ["Tipo", "Vanilla, sin mods", "text-hueso"],
    ["Acceso", "Lista blanca", "text-hueso"],
    // La dirección solo aparece si los admins han decidido enseñarla (ajuste del panel).
    ...(typeof address === "string" && address ? [["Dirección", address, "text-hueso break-all font-mono !text-base"]] : []),
  ];
  return (
    <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3" aria-live="polite">
      {rows.map(([label, value, color]) => (
        <div key={label} className="bg-surface p-5">
          <dt className="hud !text-[0.6875rem]">{label}</dt>
          <dd className={`mt-1.5 font-display text-lg font-bold ${color}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

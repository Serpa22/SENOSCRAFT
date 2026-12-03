"use client";

import { useStore } from "../store";
import { SectionTitle } from "./Head";

export function Rules() {
  const { total } = useStore();
  const rules = [
    ["Una vida", "Tu primera muerte es tu eliminación. Da igual que fuera un creeper, una caída tonta o tu mejor amigo: se acabó."],
    ["El último en pie gana", "No hay puntos ni votaciones. Gana quien siga vivo cuando ya no quede nadie más."],
    ["Vanilla puro", "Java 26.3, sin mods ni plugins en el servidor. El juego, tal cual."],
    ["Solo con invitación", `Lista blanca cerrada: ${total} plazas, ni una más. Las plazas de la próxima edición se piden a los admins.`],
    ["La web mira, no chiva", "Aquí se ve quién está conectado y en qué dimensión, nunca dónde. El mapa se publica con retraso. Esto no sirve para cazar a nadie."],
    ["Los admins tienen la última palabra", "Si pasa algo raro, deciden ellos. Si reviven a alguien, la web lo refleja."],
  ];
  return (
    <section id="reglas" data-section className="section-y border-t border-line bg-surface">
      <div className="container-x">
        <SectionTitle kicker="Lo que firmaste al entrar">
          Las <span className="text-accent">reglas</span>
        </SectionTitle>
        <ol className="mt-10 grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
          {rules.map(([title, text], i) => (
            <li key={title} className="reveal bg-surface p-6" style={{ ["--d" as string]: `${i * 60}ms` }}>
              <p className="font-pixel text-3xl font-bold text-accent">{String(i + 1).padStart(2, "0")}</p>
              <h3 className="h-display mt-3 text-lg">{title}</h3>
              <p className="mt-2 text-text-2">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

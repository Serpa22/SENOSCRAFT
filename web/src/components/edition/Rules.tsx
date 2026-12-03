"use client";

import { useStore } from "../store";
import { SectionTitle } from "./Head";

export function Rules() {
  const { total } = useStore();
  const rules = [
    ["Una vida", "Si mueres, caes: pasas a espectador y tu lápida va al cementerio. Da igual que fuera un creeper, una caída tonta o tu mejor amigo."],
    ["El ritual", "Hasta el día 10, los vivos pueden traer de vuelta a un caído: su cabeza en la mano, 4 bloques de diamante, 4 de oro, una estrella del Nether y un tótem. Una sola vez por alma. Después, el ritual se cierra para siempre."],
    ["El mundo se endurece", "Cada pocos días la partida sube un escalón de dificultad. Lo que el día 1 era un paseo, el día 30 te mata."],
    ["El último en pie gana", "No hay puntos ni votaciones. Gana quien siga vivo cuando ya no quede nadie más."],
    ["Sin mods", "Java 26.3 con el datapack de SENOSDEATH. Ni mods ni plugins: entras con el juego de siempre."],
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
        <ol className="mt-10 grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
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

import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { ServerStatus } from "@/components/ServerStatus";

export const metadata: Metadata = {
  title: "Sobre el servidor",
  description: "Qué es SENOS: un servidor privado de Minecraft entre amigos que se juega por ediciones. Java 26.3, vanilla y con lista blanca.",
};

export default function ServerPage() {
  return (
    <main>
      <PageHead
        kicker="Sobre el servidor"
        title={<>Qué es <span className="text-accent">SENOS</span></>}
        lead="Un servidor privado de Minecraft entre amigos. Se juega por ediciones, y cada una tiene sus reglas y su historia."
      />
      <div className="container-x section-y !pt-12">
        <ServerStatus />
        <div className="mt-14 grid gap-12 lg:grid-cols-2">
          <div className="prose-senos">
            <h2 className="!mt-0">Las ediciones</h2>
            <p>
              <Link href="/senoscraft-i">SENOSCRAFT I</Link> y <Link href="/senoscraft-ii">SENOSCRAFT II</Link> fueron las dos primeras.
              Su archivo está sellado y se irá abriendo poco a poco.
            </p>
            <p>
              <strong>SENOSDEATH III</strong> es la edición en curso, desde el 1 de diciembre de 2026: muerte permanente. Quien muere,
              queda fuera. El último en pie gana.
            </p>
            <h2>Cómo funciona esta web</h2>
            <p>
              Nadie la actualiza a mano. Un programa mira el servidor desde fuera y cuenta lo que pasa: quién entra, quién cae y cómo.
              <strong> No hay nada instalado dentro del juego</strong> y la web no cambia la partida: solo observa.
            </p>
            <p>
              Tampoco sirve para cazar a nadie: no se enseñan posiciones, y nunca se guarda el chat. Más detalles en{" "}
              <Link href="/legal/privacidad">privacidad</Link>.
            </p>
          </div>
          <div className="flex flex-col gap-4">
            <div className="chamfer border border-line bg-surface p-6">
              <p className="hud hud-accent">¿Quieres jugar?</p>
              <h2 className="h-display mt-3 text-2xl">Plazas contadas</h2>
              <p className="mt-3 text-text-2">
                La edición actual está cerrada: empezó con la lista completa y aquí no hay segundas oportunidades. Para la próxima,
                habla con cualquiera de los admins. Se entra por invitación.
              </p>
            </div>
            <div className="chamfer border border-line bg-surface p-6">
              <p className="hud hud-accent">Dirección del servidor</p>
              <h2 className="h-display mt-3 text-2xl">No es pública</h2>
              <p className="mt-3 text-text-2">
                Con lista blanca, a quien no esté invitado no le sirve de nada, y así nos ahorramos visitas indeseadas. Si estás en
                la lista, ya la tienes.
              </p>
            </div>
            <Link href="/senosdeath-iii" className="btn btn-primary self-start" data-magnetic>Ver la edición en directo</Link>
          </div>
        </div>
      </div>
    </main>
  );
}

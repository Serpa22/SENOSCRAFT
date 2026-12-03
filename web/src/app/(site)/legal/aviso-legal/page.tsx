import type { Metadata } from "next";
import { PageHead } from "@/components/PageHead";

export const metadata: Metadata = { title: "Aviso legal" };

export default function Page() {
  return (
    <main>
      <PageHead kicker="Legal" title="Aviso legal" />
      <div className="container-x prose-senos py-12">
        <h2 className="!mt-0">Qué es esta web</h2>
        <p>
          SENOS es un proyecto personal y sin ánimo de lucro de un grupo de amigos. Esta web cuenta lo que ocurre en su servidor
          privado de Minecraft. No vende nada, no tiene publicidad y no ofrece ningún servicio al público.
        </p>
        <h2>Relación con Minecraft</h2>
        <p>
          <strong>No es un producto oficial de Minecraft. No está aprobado ni asociado con Mojang o Microsoft.</strong> «Minecraft»
          es una marca de Mojang Synergies AB y aquí se usa solo para describir a qué se juega. La web no usa el logotipo, la
          tipografía ni las texturas del juego. Las skins que se muestran son las que cada jugador ha elegido para su cuenta.
        </p>
        <h2>Contenido</h2>
        <p>
          El diseño, los textos y el código de la web son del proyecto SENOS. Los datos de la partida (quién juega, cuánto y cómo
          acaba) se recogen automáticamente del servidor y pueden contener errores o llegar con retraso.
        </p>
        <h2>Contacto</h2>
        <p>
          Para cualquier cosa relacionada con esta web, habla con los administradores del servidor por el grupo habitual. Si no
          formas parte del grupo y necesitas contactar, pídeselo a cualquier jugador: te pondrá en contacto.
        </p>
      </div>
    </main>
  );
}

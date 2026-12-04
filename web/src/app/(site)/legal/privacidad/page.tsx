import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";

export const metadata: Metadata = { title: "Privacidad" };

export default function Page() {
  return (
    <main>
      <PageHead kicker="Legal" title="Privacidad" lead="Los jugadores son personas de verdad. Esto es lo que se enseña de ellas, y lo que no." />
      <div className="container-x prose-senos py-12">
        <h2 className="!mt-0">Qué se muestra de cada jugador</h2>
        <ul>
          <li>Su <strong>nombre de jugador</strong> y su <strong>skin</strong>, tal como los tiene en su cuenta.</li>
          <li>Sus <strong>estadísticas de juego</strong>: horas, logros, misiones, cuándo entra y sale, en qué dimensión está y, si cae, cómo y cuándo.</li>
        </ul>
        <h2>Qué no se guarda ni se muestra nunca</h2>
        <ul>
          <li><strong>El chat del juego.</strong> El programa que lee el servidor descarta esas líneas sin almacenarlas.</li>
          <li>Direcciones IP de los jugadores, nombres reales o correos.</li>
          <li><strong>Posiciones en directo.</strong> La web no dice dónde está nadie. El lugar de una muerte solo se indica como zona aproximada y con un día de retraso.</li>
          <li><strong>El mapa al momento.</strong> La imagen del mundo es una captura diaria que se publica un día después y solo tiene terreno y construcciones.</li>
        </ul>
        <h2>Si no quieres aparecer</h2>
        <p>
          Dilo a cualquiera de los administradores del servidor y te ocultarán: tu ficha, tus estadísticas y tus eventos dejan de
          verse en la web. También puedes pedir que se corrija o se borre cualquier dato tuyo.
        </p>
        <h2>Visitantes de la web</h2>
        <p>
          No hay registro, ni formularios, ni publicidad. La web no usa cookies de seguimiento (ver <Link href="/legal/cookies">cookies</Link>).
          El alojamiento (Vercel) y la base de datos (Supabase) procesan los datos técnicos imprescindibles para servir las
          páginas, como hace cualquier servidor web.
        </p>
        <h2>Fotos y vídeos</h2>
        <p>Las capturas del juego se publican con normalidad. Fotos o vídeos en los que salga la cara de alguien, solo con su permiso.</p>
      </div>
    </main>
  );
}

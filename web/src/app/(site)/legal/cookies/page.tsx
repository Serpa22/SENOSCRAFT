import type { Metadata } from "next";
import { PageHead } from "@/components/PageHead";

export const metadata: Metadata = { title: "Cookies" };

export default function Page() {
  return (
    <main>
      <PageHead kicker="Legal" title="Cookies" lead="Versión corta: no usamos. Por eso no te ha salido ningún banner." />
      <div className="container-x prose-senos py-12">
        <h2 className="!mt-0">Lo único que se guarda en tu navegador</h2>
        <p>
          Una marca temporal para no repetirte la animación de entrada cada vez que cambias de página. Se borra sola al cerrar la
          pestaña, no te identifica y no sale de tu dispositivo.
        </p>
        <h2>Lo que no hay</h2>
        <ul>
          <li>Cookies de publicidad o de redes sociales.</li>
          <li>Cookies de analítica que te sigan entre visitas.</li>
        </ul>
        <p>Si esto cambia algún día, esta página lo dirá antes de que ocurra.</p>
      </div>
    </main>
  );
}

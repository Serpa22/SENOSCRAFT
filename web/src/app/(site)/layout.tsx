import { Effects } from "@/components/Effects";
import { Nav } from "@/components/Nav";
import { SiteBanner } from "@/components/SiteBanner";
import { EliminationOverlay, Footer } from "@/components/Sections";
import { StoreProvider } from "@/components/store";

/** Marco común: datos en directo, navegación, pie y aviso de eliminación en todas las páginas. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <StoreProvider>
      <a href="#contenido" className="btn btn-primary fixed left-4 top-4 z-[100] -translate-y-24 focus:translate-y-0">
        Saltar al contenido
      </a>
      <Nav />
      <SiteBanner />
      <div id="contenido">{children}</div>
      <Footer />
      <EliminationOverlay />
      <Effects />
    </StoreProvider>
  );
}

import { cacheLife } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { Effects } from "@/components/Effects";
import { Nav } from "@/components/Nav";
import { SiteBanner } from "@/components/SiteBanner";
import { EliminationOverlay, Footer } from "@/components/Sections";
import { StoreProvider } from "@/components/store";
import { type Snapshot, fetchSnapshot } from "@/lib/live";

/** Foto del estado de la edición para la primera carga. Se rehace como mucho cada medio minuto; el navegador la pone al día al instante. */
async function initialSnapshot(): Promise<Snapshot | null> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 3600 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    return await Promise.race([fetchSnapshot(db), new Promise<null>((ok) => setTimeout(() => ok(null), 4000))]);
  } catch {
    return null;
  }
}

/** Marco común: datos en directo, navegación, pie y aviso de eliminación en todas las páginas. */
export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const initial = await initialSnapshot();
  return (
    <StoreProvider initial={initial}>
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

import { Effects } from "@/components/Effects";
import { Hero } from "@/components/Hero";
import { Intro } from "@/components/Intro";
import { KillFeed } from "@/components/KillFeed";
import { Los12 } from "@/components/Los12";
import { Nav } from "@/components/Nav";
import { Editions, EliminationOverlay, Footer, Outro, Stats } from "@/components/Sections";
import { StoreProvider } from "@/components/store";
import { Survivors } from "@/components/Survivors";

export default function Home() {
  return (
    <StoreProvider>
      <Intro />
      <Nav />
      <main>
        <Hero />
        <p className="border-y border-line bg-elevated px-4 py-2 text-center font-mono text-xs text-text-2">
          MAQUETA DE DISEÑO · Los jugadores y eventos son de demostración hasta conectar el servidor real.
        </p>
        <Survivors />
        <KillFeed />
        <Los12 />
        <Stats />
        <Editions />
        <Outro />
      </main>
      <Footer />
      <EliminationOverlay />
      <Effects />
    </StoreProvider>
  );
}

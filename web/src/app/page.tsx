import { DemoBanner } from "@/components/DemoBanner";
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
        <DemoBanner />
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

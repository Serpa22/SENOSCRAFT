import type { Metadata } from "next";
import { DemoBanner } from "@/components/DemoBanner";
import { KillFeed } from "@/components/KillFeed";
import { Los12 } from "@/components/Los12";
import { Chronicle } from "@/components/edition/Chronicle";
import { GallerySection } from "@/components/edition/GallerySection";
import { Graveyard } from "@/components/edition/Graveyard";
import { EditionHead, SectionNav } from "@/components/edition/Head";
import { MapSection } from "@/components/edition/MapSection";
import { LiveNow } from "@/components/edition/LiveNow";
import { Missions } from "@/components/edition/Missions";
import { Ranking } from "@/components/edition/Ranking";
import { Rules } from "@/components/edition/Rules";
import { Winner } from "@/components/edition/Winner";

export const metadata: Metadata = {
  title: "SENOSDEATH III — En directo",
  description: "Quién sigue vivo, quién ha caído y cómo. Cementerio, ranking, misiones y crónica de SENOSDEATH III, en directo.",
};

export default function EditionPage() {
  return (
    <main>
      <EditionHead />
      <DemoBanner />
      <SectionNav />
      <Winner />
      <LiveNow />
      <KillFeed />
      <Los12 />
      <Graveyard />
      <MapSection />
      <Ranking />
      <Missions />
      <Chronicle />
      <GallerySection />
      <Rules />
    </main>
  );
}

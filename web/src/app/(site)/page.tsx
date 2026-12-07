import Link from "next/link";
import { DemoBanner } from "@/components/DemoBanner";
import { Descent } from "@/components/Descent";
import { Hero } from "@/components/Hero";
import { Intro } from "@/components/Intro";
import { KillFeed } from "@/components/KillFeed";
import { Los12 } from "@/components/Los12";
import { Editions, Outro, Stats } from "@/components/Sections";
import { Survivors } from "@/components/Survivors";

export default function Home() {
  return (
    <>
      <Intro />
      <main>
        <Hero />
        <DemoBanner />
        <Survivors />
        <Descent />
        <KillFeed />
        <Los12 />
        <div className="container-x -mt-10 pb-20 text-center sm:-mt-16">
          <Link href="/senosdeath-iii" className="btn btn-primary" data-magnetic>
            Cementerio, ranking y crónica →
          </Link>
        </div>
        <Stats />
        <Editions />
        <Outro />
      </main>
    </>
  );
}

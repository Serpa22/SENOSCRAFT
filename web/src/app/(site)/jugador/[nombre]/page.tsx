import type { Metadata } from "next";
import { Suspense } from "react";
import { PlayerView } from "@/components/PlayerView";

export async function generateMetadata({ params }: PageProps<"/jugador/[nombre]">): Promise<Metadata> {
  const name = decodeURIComponent((await params).nombre);
  return {
    title: `${name} — Expediente`,
    description: `Estado, horas jugadas, logros y misiones de ${name} en SENOSDEATH III.`,
  };
}

export default function PlayerPage() {
  return (
    <Suspense fallback={<main className="min-h-[80svh] pt-16" />}>
      <PlayerView />
    </Suspense>
  );
}

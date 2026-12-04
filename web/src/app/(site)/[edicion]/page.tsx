import type { Metadata } from "next";
import { Suspense } from "react";
import { EditionArchive } from "@/components/EditionArchive";

const KNOWN: Record<string, string> = { "senoscraft-i": "SENOSCRAFT I", "senoscraft-ii": "SENOSCRAFT II" };

export function generateStaticParams() {
  return Object.keys(KNOWN).map((edicion) => ({ edicion }));
}

export async function generateMetadata({ params }: PageProps<"/[edicion]">): Promise<Metadata> {
  const slug = (await params).edicion;
  const name = KNOWN[slug] ?? slug.replaceAll("-", " ").toUpperCase();
  return { title: `${name} — Archivo`, description: `El archivo de ${name}: quién jugó, cómo acabó y lo que quedó para el recuerdo.` };
}

export default function ArchivePage() {
  return (
    <Suspense fallback={<main className="min-h-[80svh] pt-16" />}>
      <EditionArchive />
    </Suspense>
  );
}

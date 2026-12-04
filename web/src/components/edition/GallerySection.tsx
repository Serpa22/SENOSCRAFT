"use client";

import { Gallery } from "../Gallery";
import { useStore } from "../store";

/** Galería de la edición en curso (en modo demostración aparece vacía). */
export function GallerySection() {
  const { editionId } = useStore();
  return <Gallery editionId={editionId} />;
}

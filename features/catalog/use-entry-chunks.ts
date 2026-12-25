import { useState } from "react";
import { useNearViewport } from "@/lib/use-near-viewport";
import type { CatalogEntry } from "@/types/media";

// Fills whole rows at every column count the thumbnails use (3 to 6), so
// chunks stack without gaps.
const CHUNK_SIZE = 60;

/** Splits a list so that each part can wait to be drawn until it's near the screen. */
export function chunkEntries(entries: CatalogEntry[]): CatalogEntry[][] {
  return Array.from({ length: Math.ceil(entries.length / CHUNK_SIZE) }, (_, index) =>
    entries.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE),
  );
}

/**
 * Whether to draw a chunk in full yet. Until then it holds its space with
 * blanks: drawing over a thousand covers at once freezes a phone for seconds.
 */
export function useChunkReveal<ElementType extends Element>(isFirst: boolean) {
  const [revealed, setRevealed] = useState(isFirst);
  const chunkRef = useNearViewport<ElementType>(!revealed, () => setRevealed(true));
  return { chunkRef, revealed };
}

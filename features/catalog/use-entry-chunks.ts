import { useState } from "react";
import { useNearViewport } from "@/lib/use-near-viewport";
import type { CatalogEntry } from "@/types/media";

// Fills whole rows at every column count the thumbnails use (3 to 6), so
// chunks stack without gaps.
const CHUNK_SIZE = 60;

export interface EntryChunk {
  // Where its first entry is in the whole list.
  start: number;
  // The author to name above it, when it's the first of theirs.
  heading: string | null;
  entries: CatalogEntry[];
}

const authorHeading = ({ mediaItem }: CatalogEntry) => mediaItem.author?.filedAs ?? "Unknown author";

/**
 * Splits a list so that each part can wait to be drawn until it's near the
 * screen. By author, each author's books also start a new part.
 */
export function chunkEntries(entries: CatalogEntry[], byAuthor = false): EntryChunk[] {
  const chunks: EntryChunk[] = [];
  entries.forEach((entry, index) => {
    const current = chunks.at(-1);
    const startsAuthor = byAuthor && (index === 0 || authorHeading(entry) !== authorHeading(entries[index - 1]!));
    if (current && !startsAuthor && current.entries.length < CHUNK_SIZE) current.entries.push(entry);
    else chunks.push({ start: index, heading: startsAuthor ? authorHeading(entry) : null, entries: [entry] });
  });
  return chunks;
}

/**
 * Whether to draw a chunk in full yet. Until then it holds its space with
 * blanks: drawing over a thousand covers at once freezes a phone for seconds.
 */
export function useChunkReveal<ElementType extends Element>({ start }: EntryChunk) {
  const [revealed, setRevealed] = useState(start < CHUNK_SIZE);
  const chunkRef = useNearViewport<ElementType>(!revealed, () => setRevealed(true));
  return { chunkRef, revealed };
}

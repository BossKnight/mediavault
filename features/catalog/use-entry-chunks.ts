import { useState } from "react";
import { useNearViewport } from "@/lib/use-near-viewport";
import { NO_SERIES, UNKNOWN_AUTHOR, type CatalogEntry } from "@/types/media";

// Fills whole rows at every column count the thumbnails use (3 to 6, and 10), so
// chunks stack without gaps.
const CHUNK_SIZE = 60;

export interface EntryChunk {
  // Where its first entry is in the whole list.
  start: number;
  // The author or series to name above it, when it's the first there.
  heading: string | null;
  entries: CatalogEntry[];
}

/** What a list puts its entries under. */
export type EntryGrouping = "author" | "series";

const HEADINGS: Record<EntryGrouping, (entry: CatalogEntry) => string> = {
  author: ({ mediaItem }) => mediaItem.author?.filedAs ?? UNKNOWN_AUTHOR,
  series: ({ seriesLabel }) => seriesLabel ?? NO_SERIES,
};

/**
 * Splits a list so that each part can wait to be drawn until it's near the
 * screen. Grouped, each author or series also starts a new part.
 */
export function chunkEntries(entries: CatalogEntry[], groupBy: EntryGrouping | null = null): EntryChunk[] {
  const chunks: EntryChunk[] = [];
  const headingOf = groupBy && HEADINGS[groupBy];
  entries.forEach((entry, index) => {
    const current = chunks.at(-1);
    const previous = entries[index - 1];
    const heading = headingOf?.(entry) ?? null;
    const startsGroup = heading !== null && (!previous || heading !== headingOf?.(previous));
    if (current && !startsGroup && current.entries.length < CHUNK_SIZE) current.entries.push(entry);
    else chunks.push({ start: index, heading: startsGroup ? heading : null, entries: [entry] });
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

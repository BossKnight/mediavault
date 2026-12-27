import { placeBySeries, type SeriesSortable } from "@/lib/series-order";
import { applySortTitles } from "@/lib/sort-title";
import { titleLetter } from "@/lib/title-letter";

export interface LetterStart {
  letter: string;
  // The place of its first title in the whole list, from 0.
  start: number;
}

/**
 * Where each letter begins once the entries are sorted by title. A series
 * counts once, at its own place, so its later films don't start a letter early.
 */
export function findLetterStarts(entries: (SeriesSortable & { sortTitle: string | null })[]): LetterStart[] {
  const starts = new Map<string, number>();
  let position = 0;
  for (const place of placeBySeries(applySortTitles(entries))) {
    const letter = titleLetter(place.title);
    if (!starts.has(letter)) starts.set(letter, position);
    position += place.entries.length;
  }
  return [...starts].map(([letter, start]) => ({ letter, start }));
}

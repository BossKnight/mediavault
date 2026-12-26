import type { SeriesSortable } from "@/lib/series-order";

/**
 * Files titles the user gave a sort title by exactly that text, out of their
 * series. The rest keep following their series.
 */
export function applySortTitles<Entry extends SeriesSortable & { sortTitle: string | null }>(entries: Entry[]): Entry[] {
  return entries.map((entry) =>
    entry.sortTitle ? { ...entry, title: entry.sortTitle, series: null, seriesPosition: null } : entry,
  );
}

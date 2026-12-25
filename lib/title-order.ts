/** What an entry's place in the title sort depends on. */
export interface TitleSortable {
  id: string;
  title: string;
  comic?: { seriesName: string; seriesStartYear: number | null; issueOrder: number | null } | null;
}

const LEADING_ARTICLE = /^(?:the|an?)\s+/i;
const LEADING_PUNCTUATION = /^[^\p{L}\p{N}]+/u;

const collator = new Intl.Collator("en");

/**
 * A title as it's alphabetized: "The Amityville Horror" goes under A, and
 * "The 'Burbs" under B rather than ahead of every letter.
 */
export function titleSortKey(title: string): string {
  const trimmed = title.trim();
  const withoutArticle = trimmed.replace(LEADING_PUNCTUATION, "").replace(LEADING_ARTICLE, "");
  return withoutArticle.replace(LEADING_PUNCTUATION, "") || trimmed;
}

function compareNullsLast(a: number | null | undefined, b: number | null | undefined): number {
  if (a == null || b == null) return Number(a == null) - Number(b == null);
  return a - b;
}

/**
 * Sorts entries from A to Z. Comics sort by series, run and issue number first,
 * because "#10" comes before "#2" as text. The id settles ties, so pages never
 * repeat or skip an entry.
 */
export function sortByTitle<Entry extends TitleSortable>(entries: Entry[]): Entry[] {
  return entries
    .map((entry) => ({
      entry,
      nameKey: titleSortKey(entry.comic?.seriesName ?? entry.title),
      titleKey: titleSortKey(entry.title),
    }))
    .sort(
      (a, b) =>
        collator.compare(a.nameKey, b.nameKey) ||
        compareNullsLast(a.entry.comic?.seriesStartYear, b.entry.comic?.seriesStartYear) ||
        compareNullsLast(a.entry.comic?.issueOrder, b.entry.comic?.issueOrder) ||
        collator.compare(a.titleKey, b.titleKey) ||
        collator.compare(a.entry.title, b.entry.title) ||
        (a.entry.id < b.entry.id ? -1 : 1),
    )
    .map(({ entry }) => entry);
}

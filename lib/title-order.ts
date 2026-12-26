/** What an entry's place in the title sort depends on. */
export interface TitleSortable {
  id: string;
  title: string;
}

const LEADING_ARTICLE = /^(?:the|an?)\s+/i;
const LEADING_PUNCTUATION = /^[^\p{L}\p{N}]+/u;

// The comma in "20,000", which would otherwise make it sort as 20.
const THOUSANDS_SEPARATOR = /(?<=\d),(?=\d{3}(?!\d))/g;

// Numbers compare by value, so "3 Ninjas" comes before "10 Things I Hate About You".
const collator = new Intl.Collator("en", { numeric: true });

/**
 * A title as it's alphabetized: "The Amityville Horror" goes under A, and
 * "The 'Burbs" under B rather than ahead of every letter. "20,000 Leagues" reads
 * as 20000.
 */
export function titleSortKey(title: string): string {
  const trimmed = title.trim();
  const withoutArticle = trimmed.replace(LEADING_PUNCTUATION, "").replace(LEADING_ARTICLE, "");
  const sortKey = withoutArticle.replace(LEADING_PUNCTUATION, "") || trimmed;
  return sortKey.replace(THOUSANDS_SEPARATOR, "");
}

/**
 * Sorts entries from A to Z, with numbers ahead of A from lowest to highest.
 * The id settles ties, so pages never repeat or skip an entry.
 */
export function sortByTitle<Entry extends TitleSortable>(entries: Entry[]): Entry[] {
  return entries
    .map((entry) => ({ entry, titleKey: titleSortKey(entry.title) }))
    .sort(
      (a, b) =>
        collator.compare(a.titleKey, b.titleKey) ||
        collator.compare(a.entry.title, b.entry.title) ||
        (a.entry.id < b.entry.id ? -1 : 1),
    )
    .map(({ entry }) => entry);
}

import { comicName, genresOf, printingLines, releasedOn } from "@/lib/table-columns";
import { ownedVolumes } from "@/lib/volumes";
import type { CatalogEntry, ColumnSort } from "@/types/media";

type SortValue = string | number | null;

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

function compareValues(a: string | number, b: string | number): number {
  return typeof a === "number" && typeof b === "number" ? a - b : collator.compare(String(a), String(b));
}

/** The first of a book's copies that has the value stands for all of them. */
function firstPrinting<Key extends keyof ReturnType<typeof printingLines>[number]>(entry: CatalogEntry, key: Key) {
  return printingLines(entry).find((line) => line[key] !== null)?.[key] ?? null;
}

const isBook = ({ mediaItem }: CatalogEntry) => mediaItem.mediaType === "BOOK";

const COLUMN_VALUES: Record<ColumnSort, (entry: CatalogEntry) => SortValue> = {
  isbn: (entry) => firstPrinting(entry, "isbn"),
  format: (entry) => firstPrinting(entry, "format"),
  pages: (entry) => firstPrinting(entry, "pageCount"),
  publisher: (entry) =>
    isBook(entry) ? firstPrinting(entry, "publisher") : (entry.mediaItem.comic?.publisher ?? null),
  released: (entry) => (isBook(entry) ? firstPrinting(entry, "publicationDate") : releasedOn(entry)),
  genre: (entry) => genresOf(entry)[0] ?? null,
  issue: (entry) =>
    entry.mediaItem.mediaType === "MANGA" ? ownedVolumes(entry.copies).length || null : comicName(entry).issue,
};

/** What a table's column sorts an entry by. */
export function columnValue(entry: CatalogEntry, sort: ColumnSort): SortValue {
  return COLUMN_VALUES[sort](entry);
}

/** Sorts by a column's values, with blanks last either way. Ties keep the order they came in. */
export function sortByValue<Entry extends { id: string }>(
  entries: Entry[],
  values: ReadonlyMap<string, SortValue>,
  descending: boolean,
): Entry[] {
  const direction = descending ? -1 : 1;
  return [...entries].sort((a, b) => {
    const [first, second] = [values.get(a.id) ?? null, values.get(b.id) ?? null];
    if (first === null || second === null) return Number(first === null) - Number(second === null);
    return direction * compareValues(first, second);
  });
}

/**
 * Turns a sorted list around by group: authors run from Z to A, with each one's
 * books still in order. Entries whose group is null stay last.
 */
export function reverseGroups<Entry>(entries: Entry[], groupOf: (entry: Entry) => string | null): Entry[] {
  const groups = new Map<string | null, Entry[]>();
  for (const entry of entries) {
    const group = groupOf(entry);
    const members = groups.get(group);
    if (members) members.push(entry);
    else groups.set(group, [entry]);
  }
  const ungrouped = groups.get(null) ?? [];
  groups.delete(null);
  return [...[...groups.values()].reverse().flat(), ...ungrouped];
}

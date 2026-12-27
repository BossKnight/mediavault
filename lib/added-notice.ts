import {
  FILTER_KEYS,
  NOT_SET,
  NO_GENRE,
  NO_SERIES,
  UNKNOWN_AUTHOR,
  bookKindLabel,
  getBookKind,
  releasePeriods,
  type CatalogEntry,
  type FilterChoices,
  type FilterKey,
  type MediaType,
  type OwnershipStatus,
} from "@/types/media";

export const LIST_NAMES: Record<OwnershipStatus, string> = { OWNED: "vault", WISHLIST: "wishlist" };

/** A title to confirm, with its year when that's needed to tell it apart. */
export type NoticeTitle = string | { title: string; year: string };

/**
 * Confirms one or more items just added to a list: their titles for one or
 * two, a count beyond that.
 */
export function addedNoticeMessage(titles: NoticeTitle[], ownership: OwnershipStatus): string {
  const list = LIST_NAMES[ownership];
  if (titles.length > 2) return `Added ${titles.length} items to your ${list}.`;
  const named = titles.map((item) =>
    typeof item === "string" ? `“${item}”` : `“${item.title}” (${item.year})`,
  );
  return `Added ${named.join(" and ")} to your ${list}.`;
}

export interface ListFilters {
  q?: string;
  mediaType?: MediaType;
  choices?: FilterChoices;
}

/** What an entry is listed under in one of its section's filters. */
function filterValues(entry: CatalogEntry, key: FilterKey): string[] {
  if (key === "author") return [entry.mediaItem.author?.name ?? UNKNOWN_AUTHOR];
  if (key === "series") return [entry.seriesLabel ?? NO_SERIES];
  if (key === "date") return releasePeriods(entry.mediaItem.releaseDate);
  if (key === "genre") {
    const genres = entry.shortGenres ?? entry.mediaItem.genres;
    return genres.length > 0 ? genres : [NO_GENRE];
  }
  if (entry.mediaItem.mediaType === "BOOK") return [bookKindLabel(getBookKind(entry))];
  return entry.ownership === "WISHLIST" ? [entry.wantedFormat ?? NOT_SET] : entry.platforms;
}

function matchesChoice(entry: CatalogEntry, key: FilterKey, choice: string): boolean {
  const wanted = choice.toLowerCase();
  return filterValues(entry, key).some((value) => {
    const name = value.toLowerCase();
    // A comic just added doesn't know yet that its series needs a year ("Spider-Man (2018)").
    return name === wanted || (key === "series" && wanted.startsWith(`${name} (`));
  });
}

/**
 * Whether the list's current filters show `entry`. The filters follow the server's
 * rules (lib/catalog-query.ts), but the search is stricter: it only looks for the
 * exact text in the provider's title or the user's own, ignoring case.
 */
export function entryMatchesFilters(
  entry: CatalogEntry,
  { q, mediaType, choices = {} }: ListFilters,
): boolean {
  const query = q?.trim().toLowerCase();
  const titles = [entry.mediaItem.title, entry.titleOverride ?? ""];
  if (query && !titles.some((title) => title.toLowerCase().includes(query))) return false;
  if (mediaType && entry.mediaItem.mediaType !== mediaType) return false;
  return FILTER_KEYS.every((key) => {
    const choice = choices[key];
    return !choice || matchesChoice(entry, key, choice);
  });
}

/**
 * The notice above a list: items just added (consecutive adds to the same
 * list are confirmed together until dismissed), or an item that moved.
 */
export type ListNotice =
  | { kind: "added"; ownership: OwnershipStatus; entries: CatalogEntry[] }
  | { kind: "moved"; message: string; elsewhere: boolean; mediaType: MediaType };

export function withAddedEntry(notice: ListNotice | null, entry: CatalogEntry): ListNotice {
  if (notice?.kind === "added" && notice.ownership === entry.ownership) {
    // Adding another copy reports the same entry again.
    const others = notice.entries.filter(({ id }) => id !== entry.id);
    return { ...notice, entries: [...others, entry] };
  }
  return { kind: "added", ownership: entry.ownership, entries: [entry] };
}

/**
 * Titles for a notice, with the year added where two entries share a title
 * (an original and its remake), so the message can tell them apart.
 */
export function distinctTitles(entries: CatalogEntry[]): NoticeTitle[] {
  const counts = new Map<string, number>();
  for (const { mediaItem } of entries) {
    counts.set(mediaItem.title, (counts.get(mediaItem.title) ?? 0) + 1);
  }
  return entries.map(({ mediaItem: { title, releaseDate } }) => {
    const year = releaseDate?.slice(0, 4);
    return (counts.get(title) ?? 0) > 1 && year ? { title, year } : title;
  });
}

export function listNoticeMessage(notice: ListNotice): string {
  if (notice.kind === "moved") return notice.message;
  return addedNoticeMessage(distinctTitles(notice.entries), notice.ownership);
}

/** Ids of entries a list should highlight: ones just added to that list. */
export function highlightedEntryIds(notice: ListNotice | null, list: OwnershipStatus): Set<string> {
  if (notice?.kind !== "added" || notice.ownership !== list) return new Set();
  return new Set(notice.entries.map((entry) => entry.id));
}

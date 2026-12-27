import { matchesName } from "@/lib/name-search";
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
} from "@/types/media";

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

/** Every name a search finds an entry by: its titles, and a book's authors. */
function searchedNames({ titleOverride, englishTitle, automaticScreen, mediaItem }: CatalogEntry) {
  const { providerTitle, title, screen, mediaType, author, authors = [], creator } = mediaItem;
  const titles = [titleOverride, englishTitle, providerTitle ?? title, screen?.originalTitle, automaticScreen?.originalTitle];
  return mediaType === "BOOK" ? [...titles, creator, author?.name, author?.filedAs, ...authors] : titles;
}

/** Whether the list's current filters show `entry`, following the server's rules (lib/catalog-query.ts). */
export function entryMatchesFilters(
  entry: CatalogEntry,
  { q, mediaType, choices = {} }: ListFilters,
): boolean {
  const search = q?.trim();
  if (search && !searchedNames(entry).some((name) => name && matchesName(name, search))) return false;
  if (mediaType && entry.mediaItem.mediaType !== mediaType) return false;
  return FILTER_KEYS.every((key) => {
    const choice = choices[key];
    return !choice || matchesChoice(entry, key, choice);
  });
}

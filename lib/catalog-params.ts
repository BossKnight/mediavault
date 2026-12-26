// Shared, framework-agnostic query-param parsing for the catalog/wishlist
// list endpoints, used by both the server page components (reading Next's
// `searchParams`) and the client views (reading `useSearchParams()`), so
// the two can never silently drift on what counts as a valid value. Each
// function returns `undefined` for a missing or invalid value rather than
// a UI-only sentinel like "ALL", since these feed straight into building a
// fetch request.

import {
  FILTER_KEYS,
  MEDIA_TYPES,
  hasImdbData,
  type CatalogLayout,
  type CatalogSort,
  type FilterChoices,
  type FilterKey,
  type MediaType,
  type OwnershipStatus,
} from "@/types/media";

const SORTS: CatalogSort[] = ["recent", "author", "series", "title", "imdb", "rating"];

export function readMediaTypeParam(value: string | null | undefined): MediaType | undefined {
  return MEDIA_TYPES.includes(value as MediaType) ? (value as MediaType) : undefined;
}

/** The section the vault and wishlist open on. */
export const DEFAULT_SECTION: MediaType = "MOVIE";

/** The section to show: each page shows one media type at a time. */
export function readSectionParam(value: string | null | undefined): MediaType {
  return readMediaTypeParam(value) ?? DEFAULT_SECTION;
}

/** A link to one section of the vault or wishlist. */
export function sectionHref(ownership: OwnershipStatus, section: MediaType): string {
  const path = ownership === "WISHLIST" ? "/wishlist" : "/vault";
  return section === DEFAULT_SECTION ? path : `${path}?type=${section}`;
}

const SECTION_FILTERS: Record<MediaType, FilterKey[]> = {
  MOVIE: ["format"],
  TV: ["format"],
  GAME: ["format"],
  BOOK: ["format", "author"],
  COMIC: ["series"],
  MANGA: ["series"],
};

/** What a section can be narrowed by, in the order shown. Only the vault can. */
export function sectionFilterKeys(ownership: OwnershipStatus, section: MediaType): FilterKey[] {
  return ownership === "OWNED" ? SECTION_FILTERS[section] : [];
}

/** The filters chosen in the URL, leaving out those the section doesn't offer. */
export function readFilterChoices(
  readParam: (key: FilterKey) => string | null | undefined,
  ownership: OwnershipStatus,
  section: MediaType,
): FilterChoices {
  const offered = sectionFilterKeys(ownership, section);
  return Object.fromEntries(
    FILTER_KEYS.flatMap((key) => {
      const choice = offered.includes(key) && readParam(key)?.trim();
      return choice ? [[key, choice]] : [];
    }),
  );
}

/** How many entries to return, or undefined for the usual page. */
export function readLimitParam(value: string | null): number | undefined {
  const limit = Number(value);
  return Number.isInteger(limit) && limit > 0 ? limit : undefined;
}

/** A link to an entry's own page. */
export function itemHref(entryId: string): string {
  return `/item/${entryId}`;
}

// Thumbnails vs. list, shared by the vault and wishlist. Kept in a cookie
// rather than localStorage so the server renders the chosen layout straight
// away instead of flashing thumbnails first (see useLayoutPreference).
export const LAYOUT_COOKIE = "mediavault-layout";

export function readLayout(value: string | null | undefined): CatalogLayout {
  return value === "list" ? "list" : "grid";
}

export function readSortParam(value: string | null | undefined): CatalogSort {
  return SORTS.includes(value as CatalogSort) ? (value as CatalogSort) : "recent";
}

/** The sorts that mean something in a section: nothing on the wishlist has been rated by the user yet. */
export function sectionSorts(ownership: OwnershipStatus, section: MediaType): CatalogSort[] {
  return SORTS.filter((sort) => {
    if (sort === "imdb") return hasImdbData(section);
    if (sort === "author") return section === "BOOK";
    if (sort === "series") return section === "COMIC" || section === "MANGA";
    return sort !== "rating" || ownership === "OWNED";
  });
}

/** Books are shelved by author; everything else starts with the newest. */
export function defaultSort(section: MediaType): CatalogSort {
  return section === "BOOK" ? "author" : "recent";
}

/** The sort to use in a section: its default unless it offers the one asked for. */
export function readSectionSort(
  value: string | null | undefined,
  ownership: OwnershipStatus,
  section: MediaType,
): CatalogSort {
  return sectionSorts(ownership, section).find((sort) => sort === value) ?? defaultSort(section);
}

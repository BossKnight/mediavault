// Shared, framework-agnostic query-param parsing for the catalog/wishlist
// list endpoints, used by both the server page components (reading Next's
// `searchParams`) and the client views (reading `useSearchParams()`), so
// the two can never silently drift on what counts as a valid value. Each
// function returns `undefined` for a missing or invalid value rather than
// a UI-only sentinel like "ALL", since these feed straight into building a
// fetch request.

import {
  MEDIA_TYPES,
  hasImdbData,
  type CatalogLayout,
  type CatalogSort,
  type MediaType,
  type OwnershipStatus,
  type WatchStatus,
} from "@/types/media";

const WATCH_STATUSES: WatchStatus[] = [
  "PLAN_TO_WATCH",
  "IN_PROGRESS",
  "COMPLETED",
  "ON_HOLD",
  "DROPPED",
];
const SORTS: CatalogSort[] = ["recent", "title", "imdb", "rating"];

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

/**
 * Whether a section can be narrowed to one platform, or one disc format for
 * movies and TV shows. Only owned copies have one, so the wishlist can't be.
 */
export function hasPlatformFilter(ownership: OwnershipStatus, section: MediaType): boolean {
  return ownership === "OWNED" && (section === "GAME" || section === "MOVIE" || section === "TV");
}

/** The platform to show in a section, or null for all of them. */
export function readPlatformParam(
  value: string | null | undefined,
  ownership: OwnershipStatus,
  section: MediaType,
): string | null {
  return (hasPlatformFilter(ownership, section) && value?.trim()) || null;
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

export function readStatusParam(value: string | null | undefined): WatchStatus | undefined {
  return WATCH_STATUSES.includes(value as WatchStatus) ? (value as WatchStatus) : undefined;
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
    return sort !== "rating" || ownership === "OWNED";
  });
}

/** The sort to use in a section, falling back to "recent" when it doesn't offer the one asked for. */
export function readSectionSort(
  value: string | null | undefined,
  ownership: OwnershipStatus,
  section: MediaType,
): CatalogSort {
  const sort = readSortParam(value);
  return sectionSorts(ownership, section).includes(sort) ? sort : "recent";
}

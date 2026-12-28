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
  type ColumnSort,
  type FilterChoices,
  type FilterKey,
  type MediaType,
  type OwnershipStatus,
} from "@/types/media";

const SORTS: CatalogSort[] = ["recent", "author", "series", "title", "imdb", "rating"];

// What each table's headings sort by, beyond the sorts above.
const COLUMN_SORTS: Partial<Record<MediaType, ColumnSort[]>> = {
  BOOK: ["format", "pages", "publisher", "released", "genre"],
  COMIC: ["issue", "publisher", "released"],
  MANGA: ["issue", "publisher", "released"],
};

const columnSorts = (ownership: OwnershipStatus, section: MediaType): ColumnSort[] =>
  (ownership === "OWNED" && COLUMN_SORTS[section]) || [];

/** Whether a section has cards, and lists its titles as a table. A wished-for title has too few details for either. */
export function hasTable(ownership: OwnershipStatus, section: MediaType): boolean {
  return columnSorts(ownership, section).length > 0;
}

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
  MOVIE: ["format", "genre", "date"],
  TV: ["format", "genre", "date"],
  GAME: ["format", "genre", "date"],
  BOOK: ["author", "format", "genre", "date"],
  COMIC: ["series", "genre", "date"],
  MANGA: ["series", "genre", "date"],
};

/** What a section can be narrowed by, in the order shown. */
export function sectionFilterKeys(section: MediaType): FilterKey[] {
  return SECTION_FILTERS[section];
}

/** The filters chosen in the URL, leaving out those the section doesn't offer. */
export function readFilterChoices(
  readParam: (key: FilterKey) => string | null | undefined,
  section: MediaType,
): FilterChoices {
  const offered = sectionFilterKeys(section);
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

/** A link to an entry's own page, with Edit open. */
export function editHref(entryId: string): string {
  return `${itemHref(entryId)}?edit=1`;
}

// Thumbnails vs. list, shared by the vault and wishlist. Kept in a cookie
// rather than localStorage so the server renders the chosen layout straight
// away instead of flashing thumbnails first (see useLayoutPreference).
export const LAYOUT_COOKIE = "mediavault-layout";
// "hidden" while the details beside the list are turned off.
export const DETAILS_COOKIE = "mediavault-details";

export function readLayout(value: string | null | undefined): CatalogLayout {
  return value === "list" || value === "cards" ? value : "grid";
}

/** The layouts a section offers, its default first. */
export function sectionLayouts(ownership: OwnershipStatus, section: MediaType): CatalogLayout[] {
  return hasTable(ownership, section) ? ["cards", "list"] : ["grid", "list"];
}

/** The layout to show in a section. One choice is saved for all of them, so it may be one this section doesn't offer. */
export function readSectionLayout(saved: CatalogLayout, ownership: OwnershipStatus, section: MediaType): CatalogLayout {
  const layouts = sectionLayouts(ownership, section);
  return layouts.find((layout) => layout === saved) ?? layouts[0]!;
}

export function readSortParam(value: string | null | undefined): CatalogSort {
  const sorts = [...SORTS, ...Object.values(COLUMN_SORTS).flat()];
  return sorts.find((sort) => sort === value) ?? "recent";
}

/** Whether a sort can run from Z to A. The others start with the newest or best. */
const isReversible = (sort: CatalogSort) => !["recent", "imdb", "rating"].includes(sort);

/** Whether a list runs from Z to A. */
export function readDescendingParam(value: string | null | undefined, sort: CatalogSort): boolean {
  return value === "desc" && isReversible(sort);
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

/** Books are shelved by author; everything else goes by title. */
export function defaultSort(section: MediaType): CatalogSort {
  return section === "BOOK" ? "author" : "title";
}

/** The sort to use in a section: its default unless it offers the one asked for. */
export function readSectionSort(
  value: string | null | undefined,
  ownership: OwnershipStatus,
  section: MediaType,
): CatalogSort {
  const sorts = [...sectionSorts(ownership, section), ...columnSorts(ownership, section)];
  return sorts.find((sort) => sort === value) ?? defaultSort(section);
}

// Server-only catalog/wishlist list queries: pagination, filtering, and
// sorting all happen here on the server, not in the client. The alternative
// (fetch everything, filter/sort in the browser) doesn't hold up once a
// collection reaches the hundreds or thousands of items this product's own
// "collectors" audience is expected to reach. Shared between the API route
// (client-driven fetches: filter changes, "load more") and the server page
// components (first paint), so both build the exact same query.

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { authorsMatching, readAuthor, sortByAuthor } from "@/lib/book-author";
import { correctedAuthors, correctedCreator } from "@/lib/book-details";
import { catalogEntryInclude, toCatalogEntry } from "@/lib/catalog";
import { sectionFilterKeys } from "@/lib/catalog-params";
import { columnValue, reverseGroups, sortByValue } from "@/lib/column-sort";
import { bookOwnTitle } from "@/lib/book-series";
import { loadComicSeries } from "@/lib/comic-series";
import { correctedReleaseDate } from "@/lib/detail-corrections";
import { joinSeriesByTitle, knownGame } from "@/lib/game-series";
import { automaticSeries, effectiveSeries, type TitleSeries } from "@/lib/movie-series";
import { matchesName } from "@/lib/name-search";
import { CATALOG_PAGE_SIZE } from "@/lib/page-size";
import { buildSectionFilters, loadSectionFilters, matchesChoices } from "@/lib/section-filters";
import { loadTaggedEntries, type ListSection } from "@/lib/section-tags";
import { sortBySeries, withPlacesInSeries } from "@/lib/series-order";
import { applySortTitles } from "@/lib/sort-title";
import { findLetterStarts, type LetterStart } from "@/lib/title-letters";
import { loadStandUpGroups } from "@/lib/stand-up";
import {
  getDisplayTitle,
  hasPublisher,
  MEDIA_TYPES,
  type CatalogEntry,
  type CatalogSort,
  type CatalogStats,
  type FilterChoices,
  type MediaType,
  type OwnershipStatus,
  type SectionFilter,
  type SortNeighbors,
} from "@/types/media";

/** The most entries one request returns, when a list refreshes all it has loaded. */
const MAX_PAGE_SIZE = 2000;

export interface CatalogQueryParams {
  ownership: OwnershipStatus;
  mediaType?: MediaType;
  // Those the section doesn't offer are ignored.
  choices?: FilterChoices;
  q?: string;
  sort?: CatalogSort;
  // Z to A, for the sorts that have an A to Z.
  descending?: boolean;
}

/** A whole list, before any search or filter. */
const sectionWhere = (userId: string, { ownership, mediaType }: CatalogQueryParams): Prisma.UserMediaProgressWhereInput => ({
  userId,
  ownership,
  ...(mediaType && { mediaItem: { mediaType } }),
});

async function buildWhere(
  userId: string,
  params: CatalogQueryParams,
): Promise<Prisma.UserMediaProgressWhereInput> {
  const where = sectionWhere(userId, params);
  // Apart from `id`, which the section's filters set.
  if (params.q) where.AND = { id: { in: await findByName(where, params.q) } };

  return where;
}

/**
 * The entries a search finds, by any name of the title's or a book's authors. The provider's
 * title still finds one that was renamed. The database can't ignore accents and punctuation,
 * so names are compared here.
 */
async function findByName(where: Prisma.UserMediaProgressWhereInput, search: string): Promise<string[]> {
  const entries = await prisma.userMediaProgress.findMany({
    where,
    select: {
      id: true,
      titleOverride: true,
      englishTitle: true,
      originalTitleOverride: true,
      authorsOverride: true,
      mediaItem: { select: { mediaType: true, title: true, originalTitle: true, creator: true, authors: true } },
    },
  });
  return entries.flatMap((entry) => {
    const { mediaItem, titleOverride, englishTitle, originalTitleOverride } = entry;
    const titles = [titleOverride, englishTitle, originalTitleOverride, mediaItem.title, mediaItem.originalTitle];
    const isFound =
      titles.some((title) => title && matchesName(title, search)) ||
      (mediaItem.mediaType === "BOOK" &&
        authorsMatching([correctedCreator(entry) ?? "", ...correctedAuthors(entry)], search).length > 0);
    return isFound ? [entry.id] : [];
  });
}

type NameSort = "title" | "author" | "series";
type DatabaseSort = "recent" | "imdb" | "rating";

// Every branch ends with `id` as a tiebreaker, which is also what makes
// cursor pagination correct here: Prisma's `cursor: { id }, skip: 1`
// resumes "immediately after this row" according to whatever `orderBy` is
// passed alongside it, so a single unique id is enough to page through
// any of these orders correctly, without needing a compound cursor.
function buildOrderBy(
  sort: DatabaseSort = "recent",
): Prisma.UserMediaProgressOrderByWithRelationInput[] {
  switch (sort) {
    case "imdb":
      return [{ mediaItem: { imdbRating: { sort: "desc", nulls: "last" } } }, { id: "desc" }];
    case "rating":
      return [{ rating: { sort: "desc", nulls: "last" } }, { id: "desc" }];
    case "recent":
    default:
      // createdAt, not updatedAt: "recent" means "recently added," and
      // shouldn't reorder just because an existing item's rating or
      // notes were edited.
      return [{ createdAt: "desc" }, { id: "desc" }];
  }
}

type ListRow = Prisma.UserMediaProgressGetPayload<{ include: typeof catalogEntryInclude }>;

const sortSelect = {
  id: true,
  titleOverride: true,
  seriesOverride: true,
  seriesPosition: true,
  sortTitle: true,
  releaseDateOverride: true,
  authorsOverride: true,
  mediaItem: {
    select: {
      id: true,
      title: true,
      mediaType: true,
      source: true,
      externalId: true,
      releaseDate: true,
      originalReleaseDate: true,
      seriesName: true,
      creator: true,
    },
  },
} satisfies Prisma.UserMediaProgressSelect;

type SortRow = Prisma.UserMediaProgressGetPayload<{ select: typeof sortSelect }>;

/** What an entry's place in the title, author and series sorts depends on. */
function toSortable(
  row: SortRow,
  standUpGroups: Awaited<ReturnType<typeof loadStandUpGroups>>,
  comicSeries: Map<string, TitleSeries>,
) {
  const { seriesOverride, seriesPosition, sortTitle } = row;
  const mediaItem = { ...row.mediaItem, creator: correctedCreator(row) };
  // A series the user typed, or cleared, wins over the comic's name.
  const series =
    comicSeries.get(row.id) ||
    (seriesOverride === null && standUpGroups.get(mediaItem.id)) || effectiveSeries(mediaItem, seriesOverride);
  const title = series?.numberLabel ? bookOwnTitle(mediaItem) : mediaItem.title;
  return {
    id: row.id,
    title: getDisplayTitle({ ...row, mediaItem: { title } }),
    creator: mediaItem.creator,
    releaseDate: correctedReleaseDate(row),
    originalReleaseDate: knownGame(mediaItem)?.originalReleaseDate ?? mediaItem.originalReleaseDate,
    series,
    isWithoutSeries: mediaItem.mediaType === "GAME" && seriesOverride === null && !automaticSeries(mediaItem),
    seriesPosition,
    sortTitle,
    mediaType: mediaItem.mediaType,
  };
}

type Sortable = ReturnType<typeof toSortable>;

/** Everything that decides the order of the entries matching `where`. */
async function loadSortables(userId: string, where: Prisma.UserMediaProgressWhereInput): Promise<Sortable[]> {
  const [rows, standUpGroups, comicSeries] = await Promise.all([
    prisma.userMediaProgress.findMany({ where, select: sortSelect }),
    loadStandUpGroups(userId),
    loadComicSeries(userId),
  ]);
  return joinSeriesByTitle(rows.map((row) => toSortable(row, standUpGroups, comicSeries)));
}

/** The same for a list. `section` is the whole of it, when a search or filter narrows it to `where`. */
async function loadListSortables(
  userId: string,
  where: Prisma.UserMediaProgressWhereInput,
  section?: Prisma.UserMediaProgressWhereInput,
): Promise<Sortable[]> {
  const matching = await loadSortables(userId, where);
  // A place the user chose counts from the series' first film, which may not be among the matches. Without such a
  // place, the matches are enough to go by, so the rest isn't loaded.
  if (!section || matching.every(({ seriesPosition }) => seriesPosition === null)) return matching;
  return withPlacesInSeries(matching, applySortTitles(await loadSortables(userId, section)));
}

/** Sorts by series, with what isn't in one last. A manga entry is a whole series, so its title is the series. */
function sortBySeriesName(entries: Sortable[]): Sortable[] {
  const sorted = sortBySeries(entries);
  const isInSeries = ({ series, mediaType }: Sortable) => series !== null || mediaType === "MANGA";
  return [...sorted.filter(isInSeries), ...sorted.filter((entry) => !isInSeries(entry))];
}

const sortByOwnTitle = (entries: Sortable[]) => sortBySeries(applySortTitles(entries));

interface NameOrder {
  sort: (entries: Sortable[]) => Sortable[];
  // What stays in order when the sort is turned around. Null goes last either way.
  groupOf: (entry: Sortable) => string | null;
}

const NAME_SORTS: Record<NameSort, NameOrder> = {
  title: { sort: sortByOwnTitle, groupOf: ({ id }) => id },
  author: { sort: (entries) => sortByAuthor(applySortTitles(entries)), groupOf: ({ creator }) => readAuthor(creator)?.filedAs ?? null },
  series: {
    sort: sortBySeriesName,
    groupOf: ({ id, series, mediaType }) => series?.name ?? (mediaType === "MANGA" ? id : null),
  },
};

const DATABASE_SORTS: readonly CatalogSort[] = ["recent", "imdb", "rating"];
const isDatabaseSort = (sort: CatalogSort): sort is DatabaseSort => DATABASE_SORTS.includes(sort);
const isNameSort = (sort: CatalogSort): sort is NameSort => sort in NAME_SORTS;

/** Puts every matching entry in order. A column's ties, and its blanks, go by title. */
async function orderEntries(
  entries: Sortable[],
  sort: Exclude<CatalogSort, DatabaseSort>,
  descending: boolean,
): Promise<Sortable[]> {
  if (isNameSort(sort)) {
    const sorted = NAME_SORTS[sort].sort(entries);
    return descending ? reverseGroups(sorted, NAME_SORTS[sort].groupOf) : sorted;
  }
  // Read the way the table shows them, which takes the whole entry. Only the
  // sections small enough for a table have these sorts.
  const rows = await prisma.userMediaProgress.findMany({
    where: { id: { in: entries.map(({ id }) => id) } },
    include: catalogEntryInclude,
  });
  const values = new Map(rows.map((row) => [row.id, columnValue(toCatalogEntry(row), sort)]));
  return sortByValue(sortByOwnTitle(entries), values, descending);
}

/**
 * Up to `take` rows after the cursor's, sorted by a name or a table's column, with
 * each series kept together. The database can't skip a leading "The" or place a series by its first
 * film, so every matching title is sorted here, and only the rows on the page
 * are loaded in full.
 */
async function findRowsInOrder(
  sort: Exclude<CatalogSort, DatabaseSort>,
  descending: boolean,
  userId: string,
  where: Prisma.UserMediaProgressWhereInput,
  take: number,
  cursor?: string,
  // The whole list `where` narrows, when it does.
  section?: Prisma.UserMediaProgressWhereInput,
): Promise<ListRow[]> {
  // The cursor's own row may have left the list since, but still marks the place.
  const entries = await loadListSortables(userId, cursor ? { OR: [where, { id: cursor, userId }] } : where, section);
  const sortedIds = (await orderEntries(entries, sort, descending)).map(({ id }) => id);

  const cursorIndex = cursor ? sortedIds.indexOf(cursor) : -1;
  if (cursor && cursorIndex === -1) return [];
  const pageIds = sortedIds.slice(cursorIndex + 1, cursorIndex + 1 + take);

  const rows = await prisma.userMediaProgress.findMany({
    where: { id: { in: pageIds } },
    include: catalogEntryInclude,
  });
  const rowsById = new Map(rows.map((row) => [row.id, row]));
  return pageIds.flatMap((id) => rowsById.get(id) ?? []);
}

/** The titles an entry would sit between in its section's usual order, if it had this sort title. */
export async function fetchSortNeighbors(
  userId: string,
  entry: { id: string; ownership: OwnershipStatus; mediaItem: { mediaType: MediaType } },
  sortTitle: string,
): Promise<SortNeighbors> {
  const { mediaType } = entry.mediaItem;
  const entries = await loadSortables(userId, { userId, ownership: entry.ownership, mediaItem: { mediaType } });
  const titles = new Map(entries.map(({ id, title }) => [id, title]));
  const retitled = entries.map((item) => (item.id === entry.id ? { ...item, sortTitle } : item));

  const sorted = mediaType === "BOOK" ? NAME_SORTS.author.sort(retitled) : NAME_SORTS.title.sort(retitled);
  const index = sorted.findIndex(({ id }) => id === entry.id);
  const titleAt = (place: number) => titles.get(sorted[place]?.id ?? "") ?? null;
  return { previous: titleAt(index - 1), next: titleAt(index + 1) };
}

/** Names each comic's series the way the sidebar does, which depends on the user's other comics. */
async function withSeriesLabels(userId: string, entries: CatalogEntry[]): Promise<CatalogEntry[]> {
  if (!entries.some(({ mediaItem }) => hasPublisher(mediaItem.mediaType))) return entries;
  const comicSeries = await loadComicSeries(userId);
  return entries.map((entry) => {
    const seriesLabel = comicSeries.get(entry.id)?.name;
    return seriesLabel ? { ...entry, seriesLabel } : entry;
  });
}

export interface CatalogPage {
  entries: CatalogEntry[];
  nextCursor: string | null;
  // The section's filters counted for the choices made. On the first page only,
  // and left out when nothing is chosen, since CatalogStats has those.
  filters?: SectionFilter[];
  // The cursor's entry was deleted, so there's no telling what comes next. The list has to be loaded again.
  hasLostPlace?: boolean;
}

const isStillListed = async (userId: string, id: string) =>
  (await prisma.userMediaProgress.count({ where: { id, userId } })) > 0;

/** Limits `where` to the filters chosen, and returns the section's filters counted for them. */
async function narrowToChoices(
  userId: string,
  where: Prisma.UserMediaProgressWhereInput,
  { choices = {}, mediaType, ownership }: CatalogQueryParams,
): Promise<SectionFilter[] | undefined> {
  if (!mediaType || !sectionFilterKeys(mediaType).some((key) => choices[key])) return undefined;
  const section = { ownership, mediaType };
  const tagged = await loadTaggedEntries(userId, section);
  where.id = { in: tagged.filter((entry) => matchesChoices(entry, choices)).map(({ id }) => id) };
  return buildSectionFilters(tagged, section, choices);
}

/** Where each letter begins in the list `params` describes, sorted by title from A to Z. */
export async function fetchLetterStarts(userId: string, params: CatalogQueryParams): Promise<LetterStart[]> {
  const where = await buildWhere(userId, params);
  const narrowed = await narrowToChoices(userId, where, params);
  const section = params.q || narrowed ? sectionWhere(userId, params) : undefined;
  return findLetterStarts(await loadListSortables(userId, where, section));
}

/**
 * Fetches one page of catalog/wishlist entries. Pass the previous page's
 * `nextCursor` to continue; omit it for the first page. `limit` asks for more
 * than one page at once.
 */
export async function fetchCatalogPage(
  userId: string,
  params: CatalogQueryParams,
  cursor?: string,
  limit = CATALOG_PAGE_SIZE,
): Promise<CatalogPage> {
  const pageSize = Math.min(Math.max(limit, CATALOG_PAGE_SIZE), MAX_PAGE_SIZE);
  const where = await buildWhere(userId, params);
  const { sort = "recent", descending = false } = params;
  const narrowed = await narrowToChoices(userId, where, params);
  const filters = cursor ? undefined : narrowed;
  const isNarrowed = Boolean(params.q || narrowed);

  const rows =
    !isDatabaseSort(sort)
      ? await findRowsInOrder(sort, descending, userId, where, pageSize + 1, cursor, isNarrowed ? sectionWhere(userId, params) : undefined)
      : await prisma.userMediaProgress.findMany({
          where,
          include: catalogEntryInclude,
          orderBy: buildOrderBy(sort),
          take: pageSize + 1,
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        });

  // Nothing after the cursor usually means the list ended, but it also looks this way once the cursor's entry is
  // deleted. Asking only then costs other pages nothing.
  if (cursor && rows.length === 0 && !(await isStillListed(userId, cursor))) {
    return { entries: [], nextCursor: null, hasLostPlace: true };
  }

  const hasMore = rows.length > pageSize;
  const pageRows = hasMore ? rows.slice(0, pageSize) : rows;

  return {
    entries: await withSeriesLabels(userId, pageRows.map(toCatalogEntry)),
    nextCursor: hasMore ? pageRows[pageRows.length - 1]!.id : null,
    ...(filters && { filters }),
  };
}

export interface SectionStats {
  count: number;
  filters: SectionFilter[];
}

/** How many titles one section holds, in all and under each filter option. */
export async function fetchSectionStats(userId: string, section: ListSection): Promise<SectionStats> {
  const { ownership, mediaType } = section;
  const [count, filters] = await Promise.all([
    prisma.userMediaProgress.count({ where: { userId, ownership, mediaItem: { mediaType } } }),
    loadSectionFilters(userId, section),
  ]);
  return { count, filters };
}

/** Gathers every section's counts, from wherever `loadSection` gets them. */
export async function toCatalogStats(
  loadSection: (mediaType: MediaType) => Promise<SectionStats>,
): Promise<CatalogStats> {
  const sections = await Promise.all(
    MEDIA_TYPES.map(async (mediaType) => [mediaType, await loadSection(mediaType)] as const),
  );
  return {
    byMediaType: Object.fromEntries(
      sections.map(([mediaType, { count }]) => [mediaType, count]),
    ) as CatalogStats["byMediaType"],
    filters: Object.fromEntries(
      sections.map(([mediaType, { filters }]) => [mediaType, filters]),
    ) as CatalogStats["filters"],
  };
}

/**
 * How many titles each section and filter option holds, independent of pagination,
 * search, sort and the filters chosen, so the counts are always the true totals and switching sections
 * needs no new request. This counts from scratch; pages use `loadCatalogStats` (lib/catalog-stats.ts).
 */
export const fetchCatalogStats = (userId: string, ownership: OwnershipStatus): Promise<CatalogStats> =>
  toCatalogStats((mediaType) => fetchSectionStats(userId, { ownership, mediaType }));

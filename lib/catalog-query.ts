// Server-only catalog/wishlist list queries: pagination, filtering, and
// sorting all happen here on the server, not in the client. The alternative
// (fetch everything, filter/sort in the browser) doesn't hold up once a
// collection reaches the hundreds or thousands of items this product's own
// "collectors" audience is expected to reach. Shared between the API route
// (client-driven fetches: filter changes, "load more") and the server page
// components (first paint), so both build the exact same query.

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { authorsMatching, sortByAuthor } from "@/lib/book-author";
import { catalogEntryInclude, toCatalogEntry } from "@/lib/catalog";
import { hasPlatformFilter } from "@/lib/catalog-params";
import { joinSeriesByTitle, knownGame } from "@/lib/game-series";
import { automaticSeries, effectiveSeries } from "@/lib/movie-series";
import { countPlatforms, isOnPlatform, loadEntryPlatforms } from "@/lib/platform-counts";
import { sortBySeries } from "@/lib/series-order";
import { loadStandUpGroups } from "@/lib/stand-up";
import {
  getDisplayTitle,
  MEDIA_TYPES,
  type CatalogSort,
  type CatalogStats,
  type MediaType,
  type OwnershipStatus,
} from "@/types/media";

/** One grid's worth at the widest breakpoint (6 columns) times 10 rows. */
export const CATALOG_PAGE_SIZE = 60;

/** The most entries one request returns, when a list refreshes all it has loaded. */
const MAX_PAGE_SIZE = 2000;

export interface CatalogQueryParams {
  ownership: OwnershipStatus;
  mediaType?: MediaType;
  // A game platform, a disc format, or a book's kind; only sections with a platform filter use it.
  platform?: string;
  q?: string;
  sort?: CatalogSort;
}

async function buildWhere(
  userId: string,
  params: CatalogQueryParams,
): Promise<Prisma.UserMediaProgressWhereInput> {
  const where: Prisma.UserMediaProgressWhereInput = { userId, ownership: params.ownership };
  if (params.mediaType) {
    where.mediaItem = { mediaType: params.mediaType };
  }
  if (params.q) {
    // The provider's title still matches after a rename, so either name works.
    const matchesSearch = { contains: params.q, mode: "insensitive" } as const;
    where.OR = [{ titleOverride: matchesSearch }, { mediaItem: { title: matchesSearch } }];
    if (params.mediaType === "BOOK") {
      where.OR.push({ mediaItem: { creator: { in: await findAuthors(userId, params.q) } } });
    }
  }

  return where;
}

/** The authors on the user's lists that a search matches, by stored or displayed name. */
async function findAuthors(userId: string, search: string): Promise<string[]> {
  const books = await prisma.mediaItem.findMany({
    where: { mediaType: "BOOK", creator: { not: null }, progress: { some: { userId } } },
    distinct: ["creator"],
    select: { creator: true },
  });
  return authorsMatching(
    books.flatMap(({ creator }) => creator ?? []),
    search,
  );
}

// Every branch ends with `id` as a tiebreaker, which is also what makes
// cursor pagination correct here: Prisma's `cursor: { id }, skip: 1`
// resumes "immediately after this row" according to whatever `orderBy` is
// passed alongside it, so a single unique id is enough to page through
// any of these orders correctly, without needing a compound cursor.
function buildOrderBy(
  sort: Exclude<CatalogSort, "title" | "author"> = "recent",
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
      comic: { select: { seriesName: true, seriesStartYear: true, issueOrder: true } },
    },
  },
} satisfies Prisma.UserMediaProgressSelect;

type SortRow = Prisma.UserMediaProgressGetPayload<{ select: typeof sortSelect }>;

/** What an entry's place in the title and author sorts depends on. */
function toSortable(row: SortRow, standUpGroups: Awaited<ReturnType<typeof loadStandUpGroups>>) {
  const { mediaItem, seriesOverride, seriesPosition } = row;
  const { mediaType, comic } = mediaItem;
  return {
    id: row.id,
    title: getDisplayTitle(row),
    creator: mediaItem.creator,
    // A manga entry is the whole series, so the user's own title for it counts.
    comic: mediaType === "MANGA" && comic ? { ...comic, seriesName: getDisplayTitle(row) } : comic,
    releaseDate: mediaItem.releaseDate,
    originalReleaseDate: knownGame(mediaItem)?.originalReleaseDate ?? mediaItem.originalReleaseDate,
    // A series the user typed, or cleared, wins over the comic's name.
    series:
      (seriesOverride === null && standUpGroups.get(mediaItem.id)) || effectiveSeries(mediaItem, seriesOverride),
    isWithoutSeries: mediaType === "GAME" && seriesOverride === null && !automaticSeries(mediaItem),
    seriesPosition,
  };
}

/**
 * Up to `take` rows from A to Z, by title or author, after the cursor's, with
 * each series kept together. The database can't skip a leading "The" or place a series by its first
 * film, so every matching title is sorted here, and only the rows on the page
 * are loaded in full.
 */
async function findRowsByName(
  sort: "title" | "author",
  userId: string,
  where: Prisma.UserMediaProgressWhereInput,
  take: number,
  cursor?: string,
): Promise<ListRow[]> {
  const candidatesQuery = prisma.userMediaProgress.findMany({
    // The cursor's own row may have left the list since, but still marks the place.
    where: cursor ? { OR: [where, { id: cursor, userId }] } : where,
    select: sortSelect,
  });
  const [candidates, standUpGroups] = await Promise.all([candidatesQuery, loadStandUpGroups(userId)]);
  const sortEntries = sort === "author" ? sortByAuthor : sortBySeries;
  const entries = joinSeriesByTitle(candidates.map((row) => toSortable(row, standUpGroups)));
  const sortedIds = sortEntries(entries).map(({ id }) => id);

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

export interface CatalogPage {
  entries: ReturnType<typeof toCatalogEntry>[];
  nextCursor: string | null;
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
  const { platform, mediaType, ownership, sort } = params;
  if (platform && mediaType && hasPlatformFilter(ownership, mediaType)) {
    const owned = await loadEntryPlatforms(userId, mediaType);
    where.id = { in: owned.filter((entry) => isOnPlatform(entry, platform)).map(({ id }) => id) };
  }

  const rows =
    sort === "title" || sort === "author"
      ? await findRowsByName(sort, userId, where, pageSize + 1, cursor)
      : await prisma.userMediaProgress.findMany({
          where,
          include: catalogEntryInclude,
          orderBy: buildOrderBy(sort),
          take: pageSize + 1,
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        });

  const hasMore = rows.length > pageSize;
  const pageRows = hasMore ? rows.slice(0, pageSize) : rows;

  return {
    entries: pageRows.map(toCatalogEntry),
    nextCursor: hasMore ? pageRows[pageRows.length - 1]!.id : null,
  };
}

/**
 * How many titles each section and platform holds, independent of pagination,
 * search and sort, so the counts are always the true totals and switching sections
 * needs no new request.
 */
export async function fetchCatalogStats(userId: string, ownership: OwnershipStatus): Promise<CatalogStats> {
  const countSection = (mediaType: MediaType) =>
    prisma.userMediaProgress.count({ where: { userId, ownership, mediaItem: { mediaType } } });
  const filterable = MEDIA_TYPES.filter((mediaType) => hasPlatformFilter(ownership, mediaType));

  const [counts, platforms] = await Promise.all([
    Promise.all(MEDIA_TYPES.map(async (mediaType) => [mediaType, await countSection(mediaType)])),
    Promise.all(
      filterable.map(async (mediaType) => [
        mediaType,
        countPlatforms(await loadEntryPlatforms(userId, mediaType), mediaType),
      ]),
    ),
  ]);
  return {
    byMediaType: Object.fromEntries(counts) as CatalogStats["byMediaType"],
    platforms: Object.fromEntries(platforms) as CatalogStats["platforms"],
  };
}

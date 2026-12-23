// Server-only catalog/wishlist list queries: pagination, filtering, and
// sorting all happen here in Prisma, not in the client. The alternative
// (fetch everything, filter/sort in the browser) doesn't hold up once a
// collection reaches the hundreds or thousands of items this product's own
// "collectors" audience is expected to reach. Shared between the API route
// (client-driven fetches: filter changes, "load more") and the server page
// components (first paint), so both build the exact same query.

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { catalogEntryInclude, toCatalogEntry } from "@/lib/catalog";
import type {
  CatalogSort,
  CatalogStats,
  MediaType,
  OwnershipStatus,
  WatchStatus,
} from "@/types/media";

/** One grid's worth at the widest breakpoint (6 columns) times 10 rows. */
export const CATALOG_PAGE_SIZE = 60;

export interface CatalogQueryParams {
  ownership: OwnershipStatus;
  status?: WatchStatus;
  mediaType?: MediaType;
  q?: string;
  sort?: CatalogSort;
}

function buildWhere(userId: string, params: CatalogQueryParams): Prisma.UserMediaProgressWhereInput {
  const where: Prisma.UserMediaProgressWhereInput = { userId, ownership: params.ownership };
  if (params.status) {
    where.status = params.status;
  }
  if (params.mediaType) {
    where.mediaItem = { mediaType: params.mediaType };
  }
  if (params.q) {
    // The provider's title still matches after a rename, so either name works.
    const matchesSearch = { contains: params.q, mode: "insensitive" } as const;
    where.OR = [{ titleOverride: matchesSearch }, { mediaItem: { title: matchesSearch } }];
  }

  return where;
}

// Every branch ends with `id` as a tiebreaker, which is also what makes
// cursor pagination correct here: Prisma's `cursor: { id }, skip: 1`
// resumes "immediately after this row" according to whatever `orderBy` is
// passed alongside it, so a single unique id is enough to page through
// any of these orders correctly, without needing a compound cursor.
function buildOrderBy(sort: CatalogSort = "recent"): Prisma.UserMediaProgressOrderByWithRelationInput[] {
  switch (sort) {
    case "title":
      return [{ mediaItem: { title: "asc" } }, { id: "asc" }];
    case "rating":
      return [{ rating: { sort: "desc", nulls: "last" } }, { id: "desc" }];
    case "recent":
    default:
      // createdAt, not updatedAt: "recent" means "recently added," and
      // shouldn't reorder just because an existing item's rating or
      // status was edited.
      return [{ createdAt: "desc" }, { id: "desc" }];
  }
}

export interface CatalogPage {
  entries: ReturnType<typeof toCatalogEntry>[];
  nextCursor: string | null;
}

/**
 * Fetches one page of catalog/wishlist entries. Pass the previous page's
 * `nextCursor` to continue; omit it for the first page.
 */
export async function fetchCatalogPage(
  userId: string,
  params: CatalogQueryParams,
  cursor?: string,
): Promise<CatalogPage> {
  const rows = await prisma.userMediaProgress.findMany({
    where: buildWhere(userId, params),
    include: catalogEntryInclude,
    orderBy: buildOrderBy(params.sort),
    take: CATALOG_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const hasMore = rows.length > CATALOG_PAGE_SIZE;
  const pageRows = hasMore ? rows.slice(0, CATALOG_PAGE_SIZE) : rows;

  return {
    entries: pageRows.map(toCatalogEntry),
    nextCursor: hasMore ? pageRows[pageRows.length - 1]!.id : null,
  };
}

const MEDIA_TYPES: MediaType[] = ["MOVIE", "TV", "GAME", "BOOK"];

/**
 * Aggregate stats for the whole owned/wishlist collection, independent of
 * pagination, filters, or sort, so the stat panel's counts are always the
 * true totals, not just whatever page happens to be loaded.
 *
 * Computed with COUNT/GROUP BY/AVG queries rather than fetching every
 * matching row and reducing it in JS (the previous approach): a collector
 * with a few thousand items was still paying to pull, transfer, and
 * deserialize one row per item, on every vault/wishlist page load, just to
 * produce a handful of numbers. These few aggregate queries return the
 * same numbers without that per-row cost, and run in parallel.
 */
export async function fetchCatalogStats(userId: string, ownership: OwnershipStatus): Promise<CatalogStats> {
  const where: Prisma.UserMediaProgressWhereInput = { userId, ownership };

  const [total, statusGroups, ratingAggregate, mediaTypeCounts] = await Promise.all([
    prisma.userMediaProgress.count({ where }),
    prisma.userMediaProgress.groupBy({ by: ["status"], where, _count: { _all: true } }),
    prisma.userMediaProgress.aggregate({
      where: { ...where, rating: { not: null } },
      _avg: { rating: true },
    }),
    Promise.all(
      MEDIA_TYPES.map((mediaType) =>
        prisma.userMediaProgress.count({ where: { ...where, mediaItem: { mediaType } } }),
      ),
    ),
  ]);

  const byStatus: Record<WatchStatus, number> = {
    PLAN_TO_WATCH: 0,
    IN_PROGRESS: 0,
    COMPLETED: 0,
    ON_HOLD: 0,
    DROPPED: 0,
  };
  for (const group of statusGroups) {
    byStatus[group.status as WatchStatus] = group._count._all;
  }

  const byMediaType: Record<MediaType, number> = MEDIA_TYPES.reduce(
    (acc, mediaType, index) => ({ ...acc, [mediaType]: mediaTypeCounts[index] }),
    {} as Record<MediaType, number>,
  );

  return {
    total,
    byStatus,
    byMediaType,
    averageRating: ratingAggregate._avg.rating,
  };
}

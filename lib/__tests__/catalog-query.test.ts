import { beforeEach, describe, expect, it, vi } from "vitest";

const findMany = vi.hoisted(() => vi.fn());
const count = vi.hoisted(() => vi.fn());
const groupBy = vi.hoisted(() => vi.fn());
const aggregate = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({
  prisma: { userMediaProgress: { findMany, count, groupBy, aggregate } },
}));

import { CATALOG_PAGE_SIZE, fetchCatalogPage, fetchCatalogStats } from "@/lib/catalog-query";

function makeRow(id: string) {
  const date = new Date("2024-01-01T00:00:00.000Z");
  return {
    id,
    userId: "user-1",
    mediaItemId: `media-${id}`,
    status: "PLAN_TO_WATCH",
    ownership: "OWNED",
    rating: null,
    reviewNotes: null,
    ownedSeasons: [],
    completeSeries: false,
    platforms: [],
    copies: [],
    hoursPlayed: null,
    startedAt: null,
    completedAt: null,
    createdAt: date,
    updatedAt: date,
    mediaItem: {
      id: `media-${id}`,
      source: "TMDB",
      externalId: id,
      mediaType: "MOVIE",
      title: `Title ${id}`,
      releaseDate: null,
      coverUrl: null,
      overview: null,
      genres: [],
      creator: null,
      isbn: null,
    },
  };
}

function makeRows(count: number) {
  return Array.from({ length: count }, (_, index) => makeRow(`row-${index + 1}`));
}

function lastQuery() {
  return findMany.mock.calls.at(-1)![0];
}

beforeEach(() => {
  findMany.mockReset();
  findMany.mockResolvedValue([]);
  count.mockReset();
  count.mockResolvedValue(0);
  groupBy.mockReset();
  groupBy.mockResolvedValue([]);
  aggregate.mockReset();
  aggregate.mockResolvedValue({ _avg: { rating: null } });
});

describe("fetchCatalogPage filtering", () => {
  it("scopes to the user and ownership, with no media item filter when none is given", async () => {
    await fetchCatalogPage("user-1", { ownership: "WISHLIST" });

    expect(lastQuery().where).toEqual({ userId: "user-1", ownership: "WISHLIST" });
  });

  it("combines status, media type, and a case-insensitive search of both titles", async () => {
    await fetchCatalogPage("user-1", {
      ownership: "OWNED",
      status: "COMPLETED",
      mediaType: "BOOK",
      q: "dune",
    });

    expect(lastQuery().where).toEqual({
      userId: "user-1",
      ownership: "OWNED",
      status: "COMPLETED",
      mediaItem: { mediaType: "BOOK" },
      OR: [
        { titleOverride: { contains: "dune", mode: "insensitive" } },
        { mediaItem: { title: { contains: "dune", mode: "insensitive" } } },
      ],
    });
  });
});

describe("fetchCatalogPage sorting", () => {
  it.each([
    [undefined, [{ createdAt: "desc" }, { id: "desc" }]],
    ["recent", [{ createdAt: "desc" }, { id: "desc" }]],
    ["title", [{ mediaItem: { title: "asc" } }, { id: "asc" }]],
    ["rating", [{ rating: { sort: "desc", nulls: "last" } }, { id: "desc" }]],
  ] as const)("orders %s with an id tiebreaker", async (sort, expected) => {
    await fetchCatalogPage("user-1", { ownership: "OWNED", sort });

    expect(lastQuery().orderBy).toEqual(expected);
  });
});

describe("fetchCatalogPage pagination", () => {
  it("fetches one extra row to detect another page", async () => {
    await fetchCatalogPage("user-1", { ownership: "OWNED" });

    expect(lastQuery().take).toBe(CATALOG_PAGE_SIZE + 1);
    expect(lastQuery()).not.toHaveProperty("cursor");
  });

  it("resumes after the cursor row", async () => {
    await fetchCatalogPage("user-1", { ownership: "OWNED" }, "row-60");

    expect(lastQuery()).toMatchObject({ cursor: { id: "row-60" }, skip: 1 });
  });

  it("returns a full page and the last returned id as the cursor when more rows exist", async () => {
    findMany.mockResolvedValue(makeRows(CATALOG_PAGE_SIZE + 1));

    const page = await fetchCatalogPage("user-1", { ownership: "OWNED" });

    expect(page.entries).toHaveLength(CATALOG_PAGE_SIZE);
    expect(page.nextCursor).toBe(`row-${CATALOG_PAGE_SIZE}`);
  });

  it("returns no cursor when the page is exactly full", async () => {
    findMany.mockResolvedValue(makeRows(CATALOG_PAGE_SIZE));

    const page = await fetchCatalogPage("user-1", { ownership: "OWNED" });

    expect(page.entries).toHaveLength(CATALOG_PAGE_SIZE);
    expect(page.nextCursor).toBeNull();
  });

  it("maps rows to catalog entries with ISO date strings", async () => {
    findMany.mockResolvedValue([makeRow("row-1")]);

    const { entries } = await fetchCatalogPage("user-1", { ownership: "OWNED" });

    expect(entries[0]).toMatchObject({
      id: "row-1",
      createdAt: "2024-01-01T00:00:00.000Z",
      mediaItem: { title: "Title row-1" },
    });
  });
});

describe("fetchCatalogStats", () => {
  it("scopes every aggregate query to the user and ownership, and assembles the totals", async () => {
    const baseWhere = { userId: "user-1", ownership: "OWNED" };
    count.mockImplementation(({ where }: { where: Record<string, unknown> }) => {
      if (!where.mediaItem) return Promise.resolve(3); // the plain total count
      const { mediaType } = where.mediaItem as { mediaType: string };
      return Promise.resolve({ MOVIE: 1, BOOK: 2 }[mediaType] ?? 0);
    });
    groupBy.mockResolvedValue([
      { status: "COMPLETED", _count: { _all: 2 } },
      { status: "PLAN_TO_WATCH", _count: { _all: 1 } },
    ]);
    aggregate.mockResolvedValue({ _avg: { rating: 3 } });

    const stats = await fetchCatalogStats("user-1", "OWNED");

    // Total, status breakdown, and media-type breakdown are each scoped to
    // the same user/ownership, not the whole table.
    expect(count).toHaveBeenCalledWith({ where: baseWhere });
    expect(groupBy).toHaveBeenCalledWith({
      by: ["status"],
      where: baseWhere,
      _count: { _all: true },
    });
    expect(aggregate).toHaveBeenCalledWith({
      where: { ...baseWhere, rating: { not: null } },
      _avg: { rating: true },
    });
    for (const mediaType of ["MOVIE", "TV", "GAME", "BOOK"]) {
      expect(count).toHaveBeenCalledWith({ where: { ...baseWhere, mediaItem: { mediaType } } });
    }

    expect(stats.total).toBe(3);
    expect(stats.byStatus).toEqual({
      PLAN_TO_WATCH: 1,
      IN_PROGRESS: 0,
      COMPLETED: 2,
      ON_HOLD: 0,
      DROPPED: 0,
    });
    expect(stats.byMediaType).toEqual({ MOVIE: 1, TV: 0, GAME: 0, BOOK: 2 });
    expect(stats.averageRating).toBe(3);
  });

  it("reports no average rating when nothing is rated yet", async () => {
    const stats = await fetchCatalogStats("user-1", "WISHLIST");

    expect(stats.averageRating).toBeNull();
  });
});

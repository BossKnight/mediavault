import { beforeEach, describe, expect, it, vi } from "vitest";

const findMany = vi.hoisted(() => vi.fn());
const count = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({
  prisma: { userMediaProgress: { findMany, count } },
}));

import { CATALOG_PAGE_SIZE, fetchCatalogPage, fetchCatalogStats } from "@/lib/catalog-query";

function makeRow(id: string) {
  const date = new Date("2024-01-01T00:00:00.000Z");
  return {
    id,
    userId: "user-1",
    mediaItemId: `media-${id}`,
    ownership: "OWNED",
    rating: null,
    reviewNotes: null,
    ownedSeasons: [],
    completeSeries: false,
    platforms: [],
    copies: [],
    images: [],
    genresOverride: [],
    authorsOverride: [],
    subjectsOverride: [],
    studiosOverride: [],
    countriesOverride: [],
    illustrators: [],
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
      imdbId: null,
      imdbRating: null,
      imdbVotes: null,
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
});

describe("fetchCatalogPage filtering", () => {
  it("scopes to the user and ownership, with no media item filter when none is given", async () => {
    await fetchCatalogPage("user-1", { ownership: "WISHLIST" });

    expect(lastQuery().where).toEqual({ userId: "user-1", ownership: "WISHLIST" });
  });

  it("combines media type and a case-insensitive search of every name", async () => {
    await fetchCatalogPage("user-1", {
      ownership: "OWNED",
      mediaType: "GAME",
      q: "dune",
    });

    expect(lastQuery().where).toEqual({
      userId: "user-1",
      ownership: "OWNED",
      mediaItem: { mediaType: "GAME" },
      OR: [
        { titleOverride: { contains: "dune", mode: "insensitive" } },
        { englishTitle: { contains: "dune", mode: "insensitive" } },
        { originalTitleOverride: { contains: "dune", mode: "insensitive" } },
        {
          mediaItem: {
            OR: [
              { title: { contains: "dune", mode: "insensitive" } },
              { originalTitle: { contains: "dune", mode: "insensitive" } },
            ],
          },
        },
      ],
    });
  });
});

describe("fetchCatalogPage sorting", () => {
  it.each([
    [undefined, [{ createdAt: "desc" }, { id: "desc" }]],
    ["recent", [{ createdAt: "desc" }, { id: "desc" }]],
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
  it("counts each media type for the user and ownership", async () => {
    count.mockImplementation(({ where }: { where: { mediaItem: { mediaType: string } } }) =>
      Promise.resolve({ MOVIE: 1, BOOK: 2 }[where.mediaItem.mediaType] ?? 0),
    );

    const stats = await fetchCatalogStats("user-1", "WISHLIST");

    expect(stats).toEqual({
      byMediaType: { MOVIE: 1, TV: 0, GAME: 0, BOOK: 2, COMIC: 0, MANGA: 0 },
      filters: { MOVIE: [], TV: [], GAME: [], BOOK: [], COMIC: [], MANGA: [] },
    });
    for (const mediaType of ["MOVIE", "TV", "GAME", "BOOK", "COMIC", "MANGA"]) {
      expect(count).toHaveBeenCalledWith({
        where: { userId: "user-1", ownership: "WISHLIST", mediaItem: { mediaType } },
      });
    }
  });
});

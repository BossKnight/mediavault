import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import type { MediaItem } from "@prisma/client";
import { isMetadataStale, metadataCreateData, metadataUpdateData } from "@/lib/media-metadata";
import type { UnifiedSearchResult } from "@/types/media";

const existing: MediaItem = {
  id: "media-1",
  source: "RAWG",
  externalId: "5286",
  mediaType: "GAME",
  title: "Destroy All Humans!",
  releaseDate: new Date("2005-06-21"),
  coverUrl: "https://old.example/cover.jpg",
  overview: "Old overview",
  genres: ["Action"],
  creator: null,
  authors: [],
  subtitle: null,
  publisher: null,
  esrbRating: null,
  metacriticScores: null,
  metacriticScore: 74,
  isbn: null,
  imdbId: null,
  imdbRating: null,
  imdbVotes: null,
  seriesName: null,
  originalReleaseDate: null,
  runtimeMinutes: null,
  studios: [],
  countries: [],
  language: null,
  certification: null,
  originalTitle: null,
  tagline: null,
  backdropUrl: null,
  tvdbId: null,
  wikidataId: null,
  showStatus: null,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

const fresh: UnifiedSearchResult = {
  source: "RAWG",
  externalId: "5286",
  mediaType: "GAME",
  title: "Destroy All Humans! (2005)",
  releaseDate: null,
  coverUrl: null,
  overview: "New overview",
  genres: [],
  creator: "Pandemic Studios",
};

describe("isMetadataStale", () => {
  it("is stale only after 30 days", () => {
    const now = new Date("2026-01-31T00:00:01Z");
    expect(isMetadataStale({ updatedAt: new Date("2026-01-01T00:00:00Z") }, now)).toBe(true);
    expect(isMetadataStale({ updatedAt: new Date("2026-01-02T00:00:00Z") }, now)).toBe(false);
  });
});

describe("metadataUpdateData", () => {
  it("keeps the stored plot when the provider's is only about the edition", () => {
    const book = { ...fresh, mediaType: "BOOK" as const, overview: "A new series in flexi leather-look binding." };

    expect(metadataUpdateData(existing, book).overview).toBe("Old overview");
    expect(metadataCreateData(book).overview).toBeNull();
  });

  it("takes the provider's values but keeps stored ones it leaves empty", () => {
    expect(metadataUpdateData(existing, fresh)).toEqual({
      title: "Destroy All Humans! (2005)",
      releaseDate: existing.releaseDate,
      coverUrl: "https://old.example/cover.jpg",
      overview: "New overview",
      genres: ["Action"],
      creator: "Pandemic Studios",
      authors: [],
      subtitle: null,
      publisher: null,
      esrbRating: null,
      metacriticScore: 74,
      isbn: null,
      imdbId: null,
      seriesName: null,
      originalReleaseDate: null,
    });
  });

  it("doesn't replace a box cover with RAWG's promo art", () => {
    const boxed = { ...existing, coverUrl: "https://images.igdb.com/igdb/image/upload/t_1080p/old.jpg" };
    const promoArt = "https://media.rawg.io/media/games/1/a.jpg";
    const newBox = "https://images.igdb.com/igdb/image/upload/t_1080p/new.jpg";

    expect(metadataUpdateData(boxed, { ...fresh, coverUrl: promoArt }).coverUrl).toBe(boxed.coverUrl);
    expect(metadataUpdateData(boxed, { ...fresh, coverUrl: newBox }).coverUrl).toBe(newBox);
  });

  it("keeps the stored title when the provider has none", () => {
    expect(metadataUpdateData(existing, { ...fresh, title: "Untitled" }).title).toBe("Destroy All Humans!");
  });
});

const freshComic: UnifiedSearchResult = {
  ...fresh,
  source: "VERSEDB",
  mediaType: "COMIC",
  title: "Saga #1",
  comic: { seriesName: "Saga", seriesStartYear: 2012, issueNumber: "1", publisher: "Image Comics" },
};

describe("comic metadata", () => {
  it.each([
    ["300", 300],
    ["700.1", 700.1],
    ["-1", -1],
    ["1.MU", 1],
    ["1/2", null],
    ["Annual", null],
    [null, null],
  ])("sorts issue %j as %j", (issueNumber, issueOrder) => {
    const comic = { seriesName: "Saga", seriesStartYear: 2012, publisher: null, issueNumber };

    expect(metadataCreateData({ ...freshComic, comic }).comic?.create).toMatchObject({ issueNumber, issueOrder });
  });

  it("files a comic without details under its title", () => {
    const data = metadataCreateData({ ...freshComic, title: "Fun Home", comic: undefined });

    expect(data.comic?.create).toMatchObject({ seriesName: "Fun Home", issueNumber: null });
  });

  it("keeps stored key facts and creators when a refresh has none", () => {
    const data = metadataUpdateData(existing, { ...freshComic, keyReasons: [], creators: [] });

    expect(data).not.toHaveProperty("keyReasons");
    expect(data).not.toHaveProperty("credits");
  });

  it("stores how it was published, and keeps what a refresh doesn't say", () => {
    const publication = { coverDate: "2012-03-01", pageCount: 44, language: null };

    const created = metadataCreateData({ ...freshComic, publication }).comic?.create;
    const refreshed = metadataUpdateData(existing, { ...freshComic, publication }).comic?.upsert?.update;

    expect(created).toMatchObject({ coverDate: new Date("2012-03-01"), pageCount: 44 });
    expect(refreshed).not.toHaveProperty("language");
  });

  it("keeps the series of an Open Library comic, which knows only its publisher", () => {
    const publication = { publisher: "Scholastic", pageCount: 160 };

    const data = metadataUpdateData(existing, { ...freshComic, comic: undefined, publication });

    expect(data.comic?.upsert?.update).toEqual(publication);
  });

  it("stores nothing extra for other types", () => {
    const book = { ...fresh, mediaType: "BOOK" as const, publication: { publisher: "Scholastic", pageCount: 160 } };

    expect(metadataCreateData(book)).not.toHaveProperty("comic");
    expect(metadataUpdateData(existing, book)).not.toHaveProperty("comic");
  });
});

describe("metadataCreateData", () => {
  it("maps a result to MediaItem columns", () => {
    expect(metadataCreateData({ ...fresh, releaseDate: "2005-06-21" })).toMatchObject({
      source: "RAWG",
      externalId: "5286",
      releaseDate: new Date("2005-06-21"),
      isbn: null,
    });
  });
});

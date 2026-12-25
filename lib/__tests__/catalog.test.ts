import { describe, expect, it } from "vitest";
import { recommendNext, toCatalogEntry } from "@/lib/catalog";
import type { CatalogEntry } from "@/types/media";

function makeEntry(overrides: Partial<CatalogEntry> = {}): CatalogEntry {
  return {
    id: "entry-1",
    ownership: "OWNED",
    rating: null,
    reviewNotes: null,
    ownedSeasons: [],
    completeSeries: false,
    platforms: [],
    copies: [],
    seasonsNeedReview: false,
    hoursPlayed: null,
    startedAt: null,
    completedAt: null,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
    titleOverride: null,
    coverUrlOverride: null,
    seriesOverride: null,
    seriesPosition: null,
    mediaItem: {
      id: "media-1",
      source: "TMDB",
      externalId: "1",
      mediaType: "MOVIE",
      title: "Example",
      releaseDate: null,
      coverUrl: null,
      overview: null,
      genres: [],
      creator: null,
      isbn: null,
      imdbId: null,
      imdbRating: null,
      imdbVotes: null,
      seriesName: null,
      comic: null,
      keyReasons: [],
    },
    ...overrides,
  };
}

describe("recommendNext", () => {
  function genreEntry(id: string, overrides: Partial<CatalogEntry> = {}): CatalogEntry {
    return makeEntry({ id, mediaItem: { ...makeEntry().mediaItem, id: `media-${id}` }, ...overrides });
  }

  it("returns nothing for an empty catalog", () => {
    expect(recommendNext([])).toEqual([]);
  });

  it("returns nothing when no entries have a rating yet", () => {
    const entries = [
      genreEntry("1", { rating: null, mediaItem: { ...makeEntry().mediaItem, genres: ["Mystery"] } }),
    ];
    expect(recommendNext(entries)).toEqual([]);
  });

  it("favors genres by average rating, not by how many rated entries have them", () => {
    const entries = [
      genreEntry("sci-fi-rated", { rating: 5, mediaItem: { ...makeEntry().mediaItem, genres: ["Sci-Fi"] } }),
      genreEntry("drama-rated", { rating: 4, mediaItem: { ...makeEntry().mediaItem, genres: ["Drama"] } }),
      genreEntry("comedy-rated", { rating: 3, mediaItem: { ...makeEntry().mediaItem, genres: ["Comedy"] } }),
      // Horror has three rated entries (highest count) but the lowest average
      // rating, so it should lose out to the three higher-average genres
      // above despite the count advantage.
      genreEntry("horror-rated-1", { rating: 1, mediaItem: { ...makeEntry().mediaItem, genres: ["Horror"] } }),
      genreEntry("horror-rated-2", { rating: 1, mediaItem: { ...makeEntry().mediaItem, genres: ["Horror"] } }),
      genreEntry("horror-rated-3", { rating: 1, mediaItem: { ...makeEntry().mediaItem, genres: ["Horror"] } }),
      genreEntry("sci-fi-candidate", { rating: null, mediaItem: { ...makeEntry().mediaItem, genres: ["Sci-Fi"] } }),
      genreEntry("horror-candidate", { rating: null, mediaItem: { ...makeEntry().mediaItem, genres: ["Horror"] } }),
    ];

    const result = recommendNext(entries);

    expect(result.map((entry) => entry.id)).toContain("sci-fi-candidate");
    expect(result.map((entry) => entry.id)).not.toContain("horror-candidate");
  });

  it("only recommends entries without a rating", () => {
    const entries = [
      genreEntry("rated", { rating: 5, mediaItem: { ...makeEntry().mediaItem, genres: ["Drama"] } }),
      genreEntry("also-rated", { rating: 4, mediaItem: { ...makeEntry().mediaItem, genres: ["Drama"] } }),
      genreEntry("candidate", { rating: null, mediaItem: { ...makeEntry().mediaItem, genres: ["Drama"] } }),
    ];

    const result = recommendNext(entries);

    expect(result.map((entry) => entry.id)).toEqual(["candidate"]);
  });

  it("caps recommendations at 4", () => {
    const entries = [
      genreEntry("rated", { rating: 5, mediaItem: { ...makeEntry().mediaItem, genres: ["Drama"] } }),
      ...["a", "b", "c", "d", "e"].map((suffix) =>
        genreEntry(`candidate-${suffix}`, {
          rating: null,
          mediaItem: { ...makeEntry().mediaItem, genres: ["Drama"] },
        }),
      ),
    ];

    expect(recommendNext(entries)).toHaveLength(4);
  });

  it("never recommends a wishlist entry, even if it's unrated in a favored genre", () => {
    const entries = [
      genreEntry("rated-drama", { rating: 5, mediaItem: { ...makeEntry().mediaItem, genres: ["Drama"] } }),
      genreEntry("wishlist-candidate", {
        ownership: "WISHLIST",
        rating: null,
        mediaItem: { ...makeEntry().mediaItem, genres: ["Drama"] },
      }),
      genreEntry("owned-candidate", {
        ownership: "OWNED",
        rating: null,
        mediaItem: { ...makeEntry().mediaItem, genres: ["Drama"] },
      }),
    ];

    expect(recommendNext(entries).map((entry) => entry.id)).toEqual(["owned-candidate"]);
  });

  it("excludes unrated entries from genre scoring, but they can still surface via another rated entry's genre", () => {
    const entries = [
      genreEntry("rated-drama", { rating: 5, mediaItem: { ...makeEntry().mediaItem, genres: ["Drama"] } }),
      // Unrated, so it adds nothing to the scoring, but Drama is favored
      // because of the rated entry above.
      genreEntry("candidate", { rating: null, mediaItem: { ...makeEntry().mediaItem, genres: ["Drama"] } }),
    ];

    expect(recommendNext(entries).map((entry) => entry.id)).toEqual(["candidate"]);
  });
});

describe("toCatalogEntry", () => {
  type Row = Parameters<typeof toCatalogEntry>[0];
  const row = (fields: Partial<Row>, mediaType = "TV"): Row =>
    ({
      id: "entry-1",
      userId: "user-1",
      mediaItemId: "media-1",
      status: "PLAN_TO_WATCH",
      ownership: "OWNED",
      rating: null,
      reviewNotes: null,
      ownedSeasons: [],
      completeSeries: false,
      platforms: [],
      platform: null,
      hoursPlayed: null,
      startedAt: null,
      completedAt: null,
      createdAt: new Date("2026-01-01"),
      updatedAt: new Date("2026-01-01"),
      titleOverride: null,
      coverUrlOverride: null,
      copies: [],
      mediaItem: { id: "media-1", source: "TMDB", externalId: "60573", mediaType, title: "Silicon Valley", releaseDate: null, coverUrl: null, overview: null, genres: [], creator: null, isbn: null, createdAt: new Date(), updatedAt: new Date() },
      ...fields,
    }) as Row;

  it("reads stored copies and works out the platforms and seasons from them", () => {
    const entry = toCatalogEntry(
      row({
        platforms: ["VHS"], // stale older value, ignored once copies exist
        copies: [
          { id: "c1", progressId: "entry-1", format: "Blu-Ray", edition: null, seasons: [4], completeSeries: false, createdAt: new Date() },
          { id: "c2", progressId: "entry-1", format: "DVD", edition: "Box set", seasons: [5], completeSeries: false, createdAt: new Date() },
        ],
      }),
    );
    expect(entry.copies).toEqual([
      { id: "c1", format: "Blu-Ray", edition: null, seasons: [4], completeSeries: false },
      { id: "c2", format: "DVD", edition: "Box set", seasons: [5], completeSeries: false },
    ]);
    expect(entry).toMatchObject({ platforms: ["Blu-Ray", "DVD"], ownedSeasons: [4, 5], completeSeries: false, seasonsNeedReview: false });
  });

  it("reads an entry saved before copies existed from its older fields", () => {
    const entry = toCatalogEntry(row({ platforms: ["Blu-Ray", "DVD"], ownedSeasons: [4, 5] }));
    expect(entry.copies).toEqual([
      { id: null, format: "Blu-Ray", edition: null, seasons: [4, 5], completeSeries: false },
      { id: null, format: "DVD", edition: null, seasons: [], completeSeries: false },
    ]);
    expect(entry).toMatchObject({ platforms: ["Blu-Ray", "DVD"], ownedSeasons: [4, 5], seasonsNeedReview: true });
  });
});

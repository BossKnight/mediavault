import type { CatalogCopy, CatalogEntry, MediaType } from "@/types/media";

export const copy = (fields: Partial<CatalogCopy>): CatalogCopy => ({
  id: null,
  format: null,
  edition: null,
  seasons: [],
  completeSeries: false,
  ...fields,
});

export function makeEntry(mediaType: MediaType, fields: Partial<CatalogEntry> = {}): CatalogEntry {
  return {
    id: "entry-1",
    status: "PLAN_TO_WATCH",
    ownership: "OWNED",
    rating: null,
    reviewNotes: null,
    ownedSeasons: [],
    completeSeries: false,
    copies: [],
    seasonsNeedReview: false,
    platforms: [],
    hoursPlayed: null,
    startedAt: null,
    completedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    titleOverride: null,
    coverUrlOverride: null,
    seriesOverride: null,
    seriesPosition: null,
    mediaItem: {
      id: "media-1",
      source: "TMDB",
      externalId: "1",
      mediaType,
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
    ...fields,
  };
}

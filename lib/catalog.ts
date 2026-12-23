import type { Prisma } from "@prisma/client";
import { storedPlatforms } from "@/lib/platforms";
import type {
  CatalogEntry,
  WatchStatus,
  MediaType,
  OwnershipStatus,
} from "@/types/media";

/** Shared Prisma include so every route returns the same joined shape. */
export const catalogEntryInclude = {
  mediaItem: true,
} satisfies Prisma.UserMediaProgressInclude;

type ProgressWithMediaItem = Prisma.UserMediaProgressGetPayload<{
  include: typeof catalogEntryInclude;
}>;

/** Converts a Prisma UserMediaProgress + MediaItem row into the API/UI shape. */
export function toCatalogEntry(row: ProgressWithMediaItem): CatalogEntry {
  return {
    id: row.id,
    status: row.status as WatchStatus,
    ownership: row.ownership as OwnershipStatus,
    rating: row.rating,
    reviewNotes: row.reviewNotes,
    ownedSeasons: row.ownedSeasons,
    completeSeries: row.completeSeries,
    platforms: storedPlatforms(row),
    hoursPlayed: row.hoursPlayed,
    startedAt: row.startedAt?.toISOString() ?? null,
    completedAt: row.completedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    titleOverride: row.titleOverride,
    coverUrlOverride: row.coverUrlOverride,
    mediaItem: {
      id: row.mediaItem.id,
      source: row.mediaItem.source,
      externalId: row.mediaItem.externalId,
      mediaType: row.mediaItem.mediaType as MediaType,
      title: row.mediaItem.title,
      releaseDate: row.mediaItem.releaseDate?.toISOString() ?? null,
      coverUrl: row.mediaItem.coverUrl,
      overview: row.mediaItem.overview,
      genres: row.mediaItem.genres,
      creator: row.mediaItem.creator,
      isbn: row.mediaItem.isbn,
    },
  };
}

/**
 * A lightweight "what to try next" heuristic: surfaces plan-to-watch titles
 * in the genres the user rates highest. It only looks at the user's own
 * rated entries, not a real recommendation engine, just enough to point at
 * something worth trying next.
 *
 * Note: this only sees whatever page(s) of the catalog are currently
 * loaded in the client (see catalog-view.tsx), not the whole collection.
 */
export function recommendNext(entries: CatalogEntry[]): CatalogEntry[] {
  const genreScore = new Map<string, { sum: number; count: number }>();
  for (const entry of entries) {
    if (entry.rating == null) continue;
    for (const genre of entry.mediaItem.genres) {
      const current = genreScore.get(genre) ?? { sum: 0, count: 0 };
      current.sum += entry.rating;
      current.count += 1;
      genreScore.set(genre, current);
    }
  }

  const favoredGenres = new Set(
    [...genreScore.entries()]
      .sort((a, b) => b[1].sum / b[1].count - a[1].sum / a[1].count)
      .slice(0, 3)
      .map(([genre]) => genre),
  );

  return entries
    .filter((entry) => entry.ownership === "OWNED")
    .filter((entry) => entry.status === "PLAN_TO_WATCH")
    .filter((entry) => entry.mediaItem.genres.some((genre) => favoredGenres.has(genre)))
    .slice(0, 4);
}

// Shared types for the unified media model. These are the shapes that cross
// the boundary between external metadata providers (TMDB, RAWG), the
// database, and the UI.

export type MediaType = "MOVIE" | "TV" | "GAME" | "BOOK";

export type MetadataSource = "TMDB" | "RAWG" | "OPENLIBRARY";

export type WatchStatus =
  | "PLAN_TO_WATCH"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "ON_HOLD"
  | "DROPPED";

export const WATCH_STATUS_LABELS: Record<WatchStatus, string> = {
  PLAN_TO_WATCH: "In Backlog",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  ON_HOLD: "On Hold",
  DROPPED: "Dropped",
};

/** Whether the user owns a title or just wants to — a separate axis from WatchStatus. */
export type OwnershipStatus = "OWNED" | "WISHLIST";

export const OWNERSHIP_STATUS_LABELS: Record<OwnershipStatus, string> = {
  OWNED: "Owned",
  WISHLIST: "Wishlist",
};

export const MEDIA_TYPE_LABELS: Record<MediaType, string> = {
  MOVIE: "Movie",
  TV: "TV Show",
  GAME: "Game",
  BOOK: "Book",
};

/**
 * Games don't offer "On Hold" at all. The underlying WatchStatus values
 * are shared across media types (no schema difference) — only the label
 * and the set of choices offered in the UI vary.
 */
export function getStatusOptions(mediaType: MediaType): WatchStatus[] {
  if (mediaType === "GAME") {
    return ["PLAN_TO_WATCH", "IN_PROGRESS", "COMPLETED", "DROPPED"];
  }
  return ["PLAN_TO_WATCH", "IN_PROGRESS", "COMPLETED", "ON_HOLD", "DROPPED"];
}

// Books use their own reading-specific words ("To Read" reads more
// naturally than "In Backlog" for a book) — every other media type shares
// the default WATCH_STATUS_LABELS wording, including "In Backlog".
export function getStatusLabel(status: WatchStatus, mediaType: MediaType): string {
  if (mediaType === "BOOK") {
    if (status === "PLAN_TO_WATCH") return "To Read";
    if (status === "IN_PROGRESS") return "Reading";
    if (status === "COMPLETED") return "Read";
  }
  return WATCH_STATUS_LABELS[status];
}

/**
 * Physical media format for movies and TV shows, stored in the same
 * `platform` column games use for their platform (PS5, PC, Switch, ...).
 */
export const PHYSICAL_FORMATS = ["VHS", "DVD", "Blu-Ray", "4K UHD"] as const;
export type PhysicalFormat = (typeof PHYSICAL_FORMATS)[number];

/** Physical book format, stored in the same `platform` column as above. */
export const BOOK_FORMATS = ["Hardcover", "Paperback", "Mass Market Paperback", "Audiobook"] as const;
export type BookFormat = (typeof BOOK_FORMATS)[number];

/**
 * A single search result, normalized from whichever external provider
 * produced it. This is the shape every provider adapter must return, and the
 * shape the "Add Item" flow works with before anything is persisted.
 */
export interface UnifiedSearchResult {
  source: MetadataSource;
  externalId: string;
  mediaType: MediaType;
  title: string;
  releaseDate: string | null; // ISO date string, e.g. "2010-07-16"
  coverUrl: string | null;
  overview: string | null;
  genres: string[];
  creator: string | null;
  // Book only — carried through so a barcode-scanned title round-trips
  // straight to the catalog with its ISBN attached.
  isbn?: string | null;
}

/**
 * A catalog entry as the frontend consumes it: the global media metadata
 * joined with the current user's personal progress on it.
 */
export interface CatalogEntry {
  id: string; // UserMediaProgress id
  status: WatchStatus;
  ownership: OwnershipStatus;
  rating: number | null;
  reviewNotes: string | null;
  ownedSeasons: number[];
  completeSeries: boolean;
  platform: string | null;
  hoursPlayed: number | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  // Per-user corrections for a missing or wrong title/cover — null means
  // "use mediaItem's value as-is." Use getDisplayTitle/getDisplayCoverUrl
  // below rather than reading mediaItem.title/coverUrl directly, so every
  // display site respects an override the same way.
  titleOverride: string | null;
  coverUrlOverride: string | null;
  mediaItem: {
    id: string;
    source: MetadataSource;
    externalId: string;
    mediaType: MediaType;
    title: string;
    releaseDate: string | null;
    coverUrl: string | null;
    overview: string | null;
    genres: string[];
    creator: string | null;
    isbn: string | null;
  };
}

type DisplayTitleSource = Pick<CatalogEntry, "titleOverride"> & {
  mediaItem: Pick<CatalogEntry["mediaItem"], "title">;
};

/** The title to show: the user's override if they set one, else the shared title. */
export function getDisplayTitle(entry: DisplayTitleSource): string {
  return entry.titleOverride?.trim() || entry.mediaItem.title;
}

type DisplayCoverSource = Pick<CatalogEntry, "coverUrlOverride"> & {
  mediaItem: Pick<CatalogEntry["mediaItem"], "coverUrl">;
};

/** The cover URL to show: the user's override if they set one, else the shared cover. */
export function getDisplayCoverUrl(entry: DisplayCoverSource): string | null {
  return entry.coverUrlOverride?.trim() || entry.mediaItem.coverUrl;
}

export interface CatalogStats {
  total: number;
  byStatus: Record<WatchStatus, number>;
  byMediaType: Record<MediaType, number>;
  averageRating: number | null;
}

/** How the catalog grid orders entries. Defaults to "recent". */
export type CatalogSort = "recent" | "title" | "rating";

export const CATALOG_SORT_LABELS: Record<CatalogSort, string> = {
  recent: "Recently added",
  title: "Title",
  rating: "Rating",
};

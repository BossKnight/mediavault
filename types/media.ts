// Shared types for the unified media model. These are the shapes that cross
// the boundary between external metadata providers (TMDB, RAWG, Open
// Library, VerseDB), the database, and the UI.

export type MediaType = "MOVIE" | "TV" | "GAME" | "BOOK" | "COMIC";

/** Every media type, in the order the app lists them. */
export const MEDIA_TYPES: readonly MediaType[] = ["MOVIE", "TV", "GAME", "BOOK", "COMIC"];

export type MetadataSource = "TMDB" | "RAWG" | "OPENLIBRARY" | "VERSEDB";

export type WatchStatus =
  | "PLAN_TO_WATCH"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "ON_HOLD"
  | "DROPPED";

export const WATCH_STATUS_LABELS: Record<WatchStatus, string> = {
  PLAN_TO_WATCH: "In backlog",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  ON_HOLD: "On hold",
  DROPPED: "Dropped",
};

/** Whether the user owns a title or just wants to: a separate axis from WatchStatus. */
export type OwnershipStatus = "OWNED" | "WISHLIST";

export const OWNERSHIP_STATUS_LABELS: Record<OwnershipStatus, string> = {
  OWNED: "Owned",
  WISHLIST: "Wishlist",
};

export const MEDIA_TYPE_LABELS: Record<MediaType, string> = {
  MOVIE: "Movie",
  TV: "TV show",
  GAME: "Game",
  BOOK: "Book",
  COMIC: "Comic",
};

/** Names of the vault and wishlist sections, one per media type. */
export const MEDIA_TYPE_SECTION_LABELS: Record<MediaType, string> = {
  MOVIE: "Movies",
  TV: "TV shows",
  GAME: "Games",
  BOOK: "Books",
  COMIC: "Comics",
};

// For use mid-sentence ("Search for a TV show", "No TV shows match"), where
// lowercasing MEDIA_TYPE_LABELS would give "tv show".
export const MEDIA_TYPE_NOUNS: Record<MediaType, { one: string; many: string }> = {
  MOVIE: { one: "movie", many: "movies" },
  TV: { one: "TV show", many: "TV shows" },
  GAME: { one: "game", many: "games" },
  BOOK: { one: "book", many: "books" },
  COMIC: { one: "comic", many: "comics" },
};

/**
 * Games don't offer "On hold" at all. The underlying WatchStatus values
 * are shared across media types (no schema difference); only the label
 * and the set of choices offered in the UI vary.
 */
export function getStatusOptions(mediaType: MediaType): WatchStatus[] {
  if (mediaType === "GAME") {
    return ["PLAN_TO_WATCH", "IN_PROGRESS", "COMPLETED", "DROPPED"];
  }
  return ["PLAN_TO_WATCH", "IN_PROGRESS", "COMPLETED", "ON_HOLD", "DROPPED"];
}

// Books and comics use reading-specific words ("To read" reads more
// naturally than "In backlog" for a book); every other media type shares
// the default WATCH_STATUS_LABELS wording, including "In backlog".
export function getStatusLabel(status: WatchStatus, mediaType: MediaType): string {
  if (mediaType === "BOOK" || mediaType === "COMIC") {
    if (status === "PLAN_TO_WATCH") return "To read";
    if (status === "IN_PROGRESS") return "Reading";
    if (status === "COMPLETED") return "Read";
  }
  return WATCH_STATUS_LABELS[status];
}

/**
 * Physical media formats for movies and TV shows, stored in a
 * copy's `format`, the same field games use for their platform (PS5, PC, ...).
 */
export const PHYSICAL_FORMATS = ["VHS", "DVD", "Blu-Ray", "4K UHD"] as const;

/** What a copy's `format` is called: games come on platforms, everything else in formats. */
export function formatLabel(mediaType: MediaType): "Platform" | "Format" {
  return mediaType === "GAME" ? "Platform" : "Format";
}

/** Most copies one entry can hold. */
export const MAX_COPIES = 20;
/** Longest edition name. */
export const MAX_EDITION_LENGTH = 80;

/** Physical book formats, stored in a copy's `format` like those above. */
export const BOOK_FORMATS = ["Hardcover", "Paperback", "Mass Market Paperback", "Audiobook"] as const;

/** Comic formats, stored in a copy's `format` like those above. */
export const COMIC_FORMATS = ["Single issue", "Trade paperback", "Hardcover", "Omnibus"] as const;

/** Where a comic sits in its series. */
export interface ComicInfo {
  seriesName: string;
  // Tells apart series that share a name, like the 1963 and 2018 runs of
  // The Amazing Spider-Man.
  seriesStartYear: number | null;
  // Text, since real issues are numbered "1/2", "700.1" and "1.MU".
  issueNumber: string | null;
  publisher: string | null;
}

export type KeyCategory = "FIRST_APPEARANCE" | "CAMEO" | "DEATH" | "ORIGIN" | "ICONIC_COVER" | "OTHER";

/** Every kind of key fact, in the order the app lists them. */
export const KEY_CATEGORIES: readonly KeyCategory[] = [
  "FIRST_APPEARANCE",
  "CAMEO",
  "DEATH",
  "ORIGIN",
  "ICONIC_COVER",
  "OTHER",
];

export const KEY_CATEGORY_LABELS: Record<KeyCategory, string> = {
  FIRST_APPEARANCE: "First appearances",
  CAMEO: "Cameos",
  DEATH: "Deaths",
  ORIGIN: "Origins",
  ICONIC_COVER: "Iconic cover",
  OTHER: "Also notable",
};

/** One reason collectors look for an issue. */
export interface KeyReason {
  category: KeyCategory;
  description: string;
}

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
  // Book only: carried through so a barcode-scanned title round-trips
  // straight to the catalog with its ISBN attached.
  isbn?: string | null;
  // Movies and TV only, from the details lookup: links to IMDb's data.
  imdbId?: string | null;
  // Movies only, from the details lookup: TMDB's collection, or empty for none.
  seriesName?: string;
  // Comics only. The key facts and creators come from the details lookup;
  // search results don't have them.
  comic?: ComicInfo;
  keyReasons?: KeyReason[];
  creators?: Credit[];
  // Comics only: a graphic novel or collected edition, not a single issue.
  // Labels search results. Not stored (the catalog API ignores it).
  isGraphicNovel?: boolean;
  // Game only: the platforms it was released on, offered as choices when
  // adding it. Not stored (the catalog API ignores it).
  availablePlatforms?: string[];
  // TV only, from the details lookup (search results don't have it): how
  // many seasons to offer when adding the show. Not stored either.
  seasonCount?: number;
}

/** One physical copy of an entry's title. */
export interface CatalogCopy {
  // null for a copy read from an entry saved before copies existed; it
  // gets an id when the entry is next saved.
  id: string | null;
  format: string | null;
  edition: string | null;
  seasons: number[];
  completeSeries: boolean;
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
  // The copies owned. platforms, ownedSeasons and completeSeries are
  // worked out from them (lib/copies.ts).
  copies: CatalogCopy[];
  // True when an older entry's seasons were put on its first copy without
  // knowing which copy holds them; the user should check.
  seasonsNeedReview: boolean;
  // Every format or platform owned, e.g. ["DVD", "4K UHD"] or ["PS2", "Xbox"].
  platforms: string[];
  hoursPlayed: number | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  // Per-user corrections for a missing or wrong title/cover: null means
  // "use mediaItem's value as-is." Use getDisplayTitle/getDisplayCoverUrl
  // below rather than reading mediaItem.title/coverUrl directly, so every
  // display site respects an override the same way.
  titleOverride: string | null;
  coverUrlOverride: string | null;
  // Movies only. The user's own series: null means automatic, and empty means
  // not in one. The position counts from 1; null means release order.
  seriesOverride: string | null;
  seriesPosition: number | null;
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
    imdbId: string | null;
    imdbRating: number | null;
    imdbVotes: number | null;
    // The automatic series (lib/movie-series.ts), movies only.
    seriesName: string | null;
    // null and empty for everything but comics.
    comic: ComicInfo | null;
    keyReasons: KeyReason[];
  };
}

/** Movies and TV shows are the only types IMDb covers. */
export function hasImdbData(mediaType: MediaType): boolean {
  return mediaType === "MOVIE" || mediaType === "TV";
}

/** Comics keep their format to the individual entry; other sections list formats and platforms. */
export function listsPlatforms(mediaType: MediaType): boolean {
  return mediaType !== "COMIC";
}

/** Movies and TV shows list a cast and crew, comics their creators. */
export function hasCredits(mediaType: MediaType): boolean {
  return hasImdbData(mediaType) || mediaType === "COMIC";
}

/** One person in a title's cast or crew. */
export interface Credit {
  name: string;
  // The character played (cast) or the job done (crew).
  role: string | null;
}

export interface TitleCredits {
  cast: Credit[];
  crew: Credit[];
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

/** How many titles each section of the vault or wishlist holds. */
export interface PlatformCount {
  platform: string;
  count: number;
}

export interface CatalogStats {
  byMediaType: Record<MediaType, number>;
  // The vault sections that can be filtered by game platform or disc format.
  platforms: Partial<Record<MediaType, PlatformCount[]>>;
}

/** How the vault is laid out: cover thumbnails or a text list. */
export type CatalogLayout = "grid" | "list";

/** How the vault orders entries. Defaults to "recent". */
export type CatalogSort = "recent" | "title" | "imdb" | "rating";

export const CATALOG_SORT_LABELS: Record<CatalogSort, string> = {
  recent: "Recently added",
  title: "Title",
  imdb: "IMDb rating",
  rating: "Your rating",
};

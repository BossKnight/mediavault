// Shared types for the unified media model. These are the shapes that cross
// the boundary between external metadata providers (TMDB, RAWG, IGDB,
// Open Library, VerseDB), the database, and the UI.

import type { CatalogCopy, CatalogPhoto, GameBox } from "@/types/catalog-copy";
import type {
  ComicInfo,
  CreatorCorrections,
  KeyReason,
  PlatformScore,
  PublicationDetails,
  ShownScreenDetails,
} from "@/types/media-details";
import type { UnifiedSearchResult } from "@/types/search-result";

export * from "@/types/catalog-copy";
export * from "@/types/media-details";

export type { UnifiedSearchResult };

export type MediaType = "MOVIE" | "TV" | "GAME" | "BOOK" | "COMIC" | "MANGA";

/** Every media type, in the order the app lists them. */
export const MEDIA_TYPES: readonly MediaType[] = ["MOVIE", "TV", "GAME", "BOOK", "COMIC", "MANGA"];

/** Where a title's details come from. MANUAL is an item the user added by hand. */
export type MetadataSource = "TMDB" | "RAWG" | "IGDB" | "OPENLIBRARY" | "VERSEDB" | "MANUAL";

/** Whether the user owns a title or just wants to. */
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
  MANGA: "Manga",
};

/** Names of the vault and wishlist sections, one per media type. */
export const MEDIA_TYPE_SECTION_LABELS: Record<MediaType, string> = {
  MOVIE: "Movies",
  TV: "TV shows",
  GAME: "Games",
  BOOK: "Books",
  COMIC: "Comics",
  MANGA: "Manga",
};

// For use mid-sentence ("Search for a TV show", "No TV shows match"), where
// lowercasing MEDIA_TYPE_LABELS would give "tv show".
export const MEDIA_TYPE_NOUNS: Record<MediaType, { one: string; many: string }> = {
  MOVIE: { one: "movie", many: "movies" },
  TV: { one: "TV show", many: "TV shows" },
  GAME: { one: "game", many: "games" },
  BOOK: { one: "book", many: "books" },
  COMIC: { one: "comic", many: "comics" },
  MANGA: { one: "manga", many: "manga" },
};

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

/** Longest title a user can give an item. */
export const MAX_TITLE_LENGTH = 200;

/** Physical book formats, stored in a copy's `format` like those above. */
export const BOOK_FORMATS = ["Hardcover", "Paperback", "Mass Market Paperback", "Audiobook"] as const;

/** Comic formats, stored in a copy's `format` like those above. */
export const COMIC_FORMATS = ["Single issue", "Trade paperback", "Hardcover", "Omnibus"] as const;

/** Manga formats, stored in a copy's `format` like those above. */
export const MANGA_FORMATS = ["Paperback", "Hardcover", "Box set"] as const;

/** Most authors, illustrators or translators one book can list. */
export const MAX_NAMES = 20;
/** Longest name of a person. */
export const MAX_NAME_LENGTH = 120;
/** Most characters one comic or manga can list. */
export const MAX_CHARACTERS = 80;
export const MAX_ISSUE_NUMBER_LENGTH = 20;
export const MAX_VARIANT_LETTER_LENGTH = 10;
export const MAX_SUBJECTS = 40;
export const MAX_SUBJECT_LENGTH = 200;

/** Longest publisher or developer name. */
export const MAX_PUBLISHER_LENGTH = 120;
export const MAX_PAGE_COUNT = 20_000;
export const MAX_GENRES = 20;
export const MAX_GENRE_LENGTH = 60;
export const MAX_OVERVIEW_LENGTH = 10_000;

export type BookKind = "FICTION" | "NONFICTION";

export const BOOK_KIND_LABELS: Record<BookKind, string> = {
  FICTION: "Fiction",
  NONFICTION: "Non-fiction",
};

/** What a book's kind is called, in its details and in the filter. */
export function bookKindLabel(kind: BookKind | null): string {
  return kind ? BOOK_KIND_LABELS[kind] : NOT_SET;
}

/** A book's author, tidied so that one author's books share one name. */
export interface BookAuthor {
  // "R.L. Stine"
  name: string;
  // "Stine, R.L."
  filedAs: string;
}

/**
 * A catalog entry as the frontend consumes it: the global media metadata
 * joined with the current user's personal progress on it.
 */
export interface CatalogEntry {
  id: string; // UserMediaProgress id
  ownership: OwnershipStatus;
  rating: number | null;
  reviewNotes: string | null;
  ownedSeasons: number[];
  completeSeries: boolean;
  // The copies owned. platforms, ownedSeasons and completeSeries are
  // worked out from them (lib/copies.ts).
  copies: CatalogCopy[];
  // Manga only: the volumes held by any copy, e.g. "1–3, 6". Written on the
  // server because sharing that code with the list grows the vault's first load.
  volumeRuns?: string;
  // The user's own photos of the item, oldest first.
  images: CatalogPhoto[];
  // Games only: one for each platform owned or wanted, in the order of the copies.
  boxes?: GameBox[];
  // Games only: the platform the list is filtered to, whose box is the one to show.
  boxPlatform?: string;
  // True when an older entry's seasons were put on its first copy without
  // knowing which copy holds them; the user should check.
  seasonsNeedReview: boolean;
  // Every format or platform owned, e.g. ["DVD", "4K UHD"] or ["PS2", "Xbox"].
  platforms: string[];
  createdAt: string;
  updatedAt: string;
  // Per-user corrections for a missing or wrong title/cover: null means
  // "use mediaItem's value as-is." Use getDisplayTitle/getDisplayCoverUrl
  // below rather than reading mediaItem.title/coverUrl directly, so every
  // display site respects an override the same way.
  titleOverride: string | null;
  coverUrlOverride: string | null;
  // Every type but manga. The user's own series: null means automatic, and empty means
  // not in one. The position counts from 1; null means release order.
  seriesOverride: string | null;
  seriesPosition: number | null;
  // The user's own text to sort by, which wins over the series. Null means automatic.
  sortTitle: string | null;
  // A numbered book's place in its published series, e.g. "Goosebumps #21".
  seriesNumber?: string;
  // Comics and manga only: the series the list files it under. Missing for a comic outside any.
  seriesLabel?: string;
  // Books, comics and manga only: from the short list the genre filter offers (lib/book-genres.ts).
  shortGenres?: string[];
  // Books only: the user's own choice. Null means automatic.
  bookKindOverride: BookKind | null;
  // Books only: as the user typed them.
  illustrators?: string[];
  // Comics and manga only.
  creatorsOverride?: CreatorCorrections;
  // Comics and manga only: the user's own name for several series listed as one.
  seriesGroup?: string | null;
  // Movies and TV only: as the user typed them.
  englishTitle?: string | null;
  outline?: string | null;
  // Wishlist only: the format or platform to look for.
  wantedFormat: string | null;
  // The provider's own values for the details the user corrected.
  // `mediaItem` holds the corrected ones, so everything shows and files by them.
  automaticDetails?: Partial<CorrectableDetails> &
    Partial<Pick<CatalogEntry["mediaItem"], "title" | "subtitle" | "authors" | "comic">> &
    Pick<CatalogEntry, "shortGenres">;
  // The same for what only movies and TV shows have.
  automaticScreen?: Partial<ShownScreenDetails>;
  mediaItem: {
    id: string;
    source: MetadataSource;
    externalId: string;
    mediaType: MediaType;
    title: string;
    // The provider's title, when `title` shows something else. A search still finds the entry by it.
    providerTitle?: string;
    releaseDate: string | null;
    coverUrl: string | null;
    overview: string | null;
    genres: string[];
    creator: string | null;
    // Games only. Null when it isn't known. A comic's is in `comic`.
    publisher?: string | null;
    // Games only. Null when it isn't known.
    esrbRating?: string | null;
    // Games only: for the platforms the user owns, or the one they want.
    metacriticScores?: PlatformScore[];
    // Books only: the first author, whom it's filed under. Null when unknown.
    author?: BookAuthor | null;
    // Books only: every author, the first one first.
    authors?: string[];
    // Books only. Null when there is none, or the title already includes it.
    subtitle?: string | null;
    // Books only: read from the title and subjects. Null when they don't say.
    bookKind?: BookKind | null;
    isbn: string | null;
    imdbId: string | null;
    imdbRating: number | null;
    imdbVotes: number | null;
    // The automatic series (lib/movie-series.ts, lib/comic-series.ts). Null for manga.
    seriesName: string | null;
    // null and empty for everything but comics and manga.
    comic: (ComicInfo & PublicationDetails) | null;
    // Movies and TV only.
    screen?: ShownScreenDetails;
    keyReasons: KeyReason[];
  };
}

/** What the user can correct about most titles, besides the title, cover and series. The publisher and ESRB rating are only a game's. */
export type CorrectableDetails = Pick<
  CatalogEntry["mediaItem"],
  "releaseDate" | "creator" | "publisher" | "esrbRating" | "genres" | "overview"
>;

/** Movies and TV shows are the only types IMDb covers. */
export function hasImdbData(mediaType: MediaType): boolean {
  return mediaType === "MOVIE" || mediaType === "TV";
}

/** Comics and manga keep their format to the individual entry; other sections list formats and platforms. */
export function listsPlatforms(mediaType: MediaType): boolean {
  return !hasPublisher(mediaType);
}

/** Comics and manga show who published them. */
export function hasPublisher(mediaType: MediaType): boolean {
  return mediaType === "COMIC" || mediaType === "MANGA";
}

/** Books and manga can be found by the ISBN printed on them, without its barcode. */
export function hasPrintedIsbn(mediaType: MediaType): boolean {
  return mediaType === "BOOK" || mediaType === "MANGA";
}

/** One person in a title's cast or crew. */
export interface Credit {
  name: string;
  // The character played (cast) or the job done (crew).
  role: string | null;
  // Movies and TV only. Null when there's no photo.
  photoUrl?: string | null;
}

export interface ShowSeason {
  // 0 holds the specials.
  number: number;
  name: string;
  overview: string | null;
  airDate: string | null;
  episodeCount: number;
}

export interface SeasonEpisode {
  number: number;
  name: string;
  overview: string | null;
  airDate: string | null;
  runtimeMinutes: number | null;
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

type DisplayCoverSource = Pick<CatalogEntry, "coverUrlOverride" | "boxes" | "boxPlatform"> & {
  mediaItem: Pick<CatalogEntry["mediaItem"], "coverUrl">;
};

/** The box to show for a game: the filtered platform's, or the first copy's. Null when the user set their own cover. */
export function getDisplayBox({ coverUrlOverride, boxes = [], boxPlatform }: Omit<DisplayCoverSource, "mediaItem">): GameBox | null {
  if (coverUrlOverride?.trim()) return null;
  const isShown = ({ platform }: GameBox) => !boxPlatform || platform.toLowerCase() === boxPlatform.toLowerCase();
  return boxes.find(isShown) ?? null;
}

/** The cover URL to show: the user's override if they set one, then a game's real box, then the shared cover. */
export function getDisplayCoverUrl(entry: DisplayCoverSource): string | null {
  return entry.coverUrlOverride?.trim() || getDisplayBox(entry)?.url || entry.mediaItem.coverUrl;
}

type BookKindSource = Pick<CatalogEntry, "bookKindOverride"> & {
  mediaItem: Pick<CatalogEntry["mediaItem"], "bookKind">;
};

/** A book's kind: the user's choice if they made one, else the automatic one. */
export function getBookKind(entry: BookKindSource): BookKind | null {
  return entry.bookKindOverride ?? entry.mediaItem.bookKind ?? null;
}

/**
 * What a section can be narrowed by, and the URL parameter that holds it.
 * "format" is a game's platform, a disc format, or fiction or non-fiction, and
 * "date" is a release decade ("1990s") or year ("1994").
 */
export type FilterKey = "format" | "author" | "series" | "genre" | "date";

export const FILTER_KEYS: readonly FilterKey[] = ["format", "author", "series", "genre", "date"];

/** The option chosen in each filter; one left out shows everything. */
export type FilterChoices = Partial<Record<FilterKey, string>>;

export interface FilterOption {
  // As stored, such as "PS4".
  value: string;
  // As shown, such as "PlayStation 4".
  label: string;
  count: number;
  // Release decades only: the years in it, newest first.
  years?: FilterOption[];
}

export interface SectionFilter {
  key: FilterKey;
  // From A to Z, or newest first for dates.
  options: FilterOption[];
  // Everything the other filters leave: titles, or volumes for owned manga.
  total: number;
  countsVolumes?: true;
}

/** Where books with no known author are listed. */
export const UNKNOWN_AUTHOR = "Unknown author";
/** Where comics outside any series are listed. */
export const NO_SERIES = "No series";
export const NO_GENRE = "No genre";
export const NO_DATE = "No date";
/** Where books of no known kind, and wishlist titles with no format chosen, are listed. */
export const NOT_SET = "Not set";

/** The decade and year a release date is listed under, such as "1990s" and "1994". */
export function releasePeriods(releaseDate: string | null): string[] {
  const year = releaseDate?.slice(0, 4);
  return year ? [`${year.slice(0, 3)}0s`, year] : [NO_DATE];
}

/** How many titles each section of the vault or wishlist holds. */
export interface CatalogStats {
  byMediaType: Record<MediaType, number>;
  filters: Partial<Record<MediaType, SectionFilter[]>>;
}

/** How the vault is laid out: cover thumbnails, cards with a few details, or a list. */
export type CatalogLayout = "grid" | "cards" | "list";

/** How a section orders entries. Its default is in lib/catalog-params.ts. */
export type CatalogSort = "recent" | "author" | "series" | "title" | "imdb" | "rating" | ColumnSort;

/** The titles just before and after an entry in its list. Null at either end. */
export interface SortNeighbors {
  previous: string | null;
  next: string | null;
}

/** The sorts that only a table's headings offer. */
export type ColumnSort = "format" | "pages" | "publisher" | "released" | "genre" | "issue";

export const CATALOG_SORT_LABELS: Record<CatalogSort, string> = {
  recent: "Recently added",
  author: "Author",
  series: "Series",
  title: "Title",
  imdb: "IMDb rating",
  rating: "Your rating",
  format: "Format",
  pages: "Pages",
  publisher: "Publisher",
  released: "Date published",
  genre: "Genre",
  issue: "Number",
};

/** What a game's barcode says about the box. */
export interface ScannedGame {
  title: string;
  platform: string | null;
  // Whether the first result is surely this game, rather than one that shares its name.
  isCertain: boolean;
}

/** What the user's vault or wishlist already holds of a title. */
export interface SavedTitle {
  ownership: OwnershipStatus;
  // "DVD · Collector's Edition", one for each copy.
  copies: string[];
  // Only the title and year fit, so it may be another version.
  isByTitle: boolean;
}

/** The titles a barcode could be, best first. */
export interface BarcodeMatches {
  results: UnifiedSearchResult[];
  game?: ScannedGame;
}

// How to show the platforms stored under a shorter name than their own.
const FULL_PLATFORM_NAMES: Record<string, string> = {
  PS5: "PlayStation 5",
  PS4: "PlayStation 4",
  PS3: "PlayStation 3",
  PS2: "PlayStation 2",
  PS1: "PlayStation",
  "PS Vita": "PlayStation Vita",
  "Switch 2": "Nintendo Switch 2",
  Switch: "Nintendo Switch",
  N64: "Nintendo 64",
  "3DS": "Nintendo 3DS",
  DS: "Nintendo DS",
  GBA: "Game Boy Advance",
  GBC: "Game Boy Color",
  Genesis: "Genesis / Mega Drive",
  Saturn: "Sega Saturn",
};

/** "PS2" -> "PlayStation 2", to show. Formats and platforms with no longer name stay as they are. */
export function platformName(stored: string): string {
  return FULL_PLATFORM_NAMES[stored] ?? stored;
}

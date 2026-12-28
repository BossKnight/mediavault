// Pure functions that turn a raw TMDB, RAWG, Open Library, or Google Books
// payload into a UnifiedSearchResult. Kept dependency-free (no fetch, no env
// access) so they are trivial to unit test.

import { toEsrbRating } from "@/lib/esrb-ratings";
import { pickSubjects } from "@/lib/book-kind";
import { bestCoverUrl } from "@/lib/covers";
import { americanGodzillaName } from "@/lib/godzilla-series";
import { collectionSeriesName } from "@/lib/movie-series";
import { canonicalPlatform, normalizePlatforms } from "@/lib/platforms";
import { languageCode, positiveInteger } from "@/lib/publication";
import { MAX_TITLE_LENGTH, type UnifiedSearchResult } from "@/types/media";
import { readScreenDetails } from "./tmdb-screen";
import type {
  GoogleBooksVolumeInfo,
  OpenLibraryBookData,
  OpenLibrarySearchDoc,
  OpenLibraryWork,
  RawgGame,
  RawgGameDetails,
  TmdbDetails,
  TmdbMovieResult,
} from "./types";

const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/w780";

// A small slice of TMDB's genre id -> name mapping, covering the genres most
// likely to appear in a personal collection. TMDB's `/search` endpoints only
// return genre_ids, not names, so we translate the common ones here rather
// than making a second request per result.
const TMDB_GENRE_NAMES: Record<number, string> = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Science Fiction",
  10770: "TV Movie",
  53: "Thriller",
  10752: "War",
  37: "Western",
  10759: "Action & Adventure",
  10762: "Kids",
  10763: "News",
  10764: "Reality",
  10765: "Sci-Fi & Fantasy",
  10766: "Soap",
  10767: "Talk",
  10768: "War & Politics",
};

export function normalizeTmdbResult(
  result: TmdbMovieResult,
  mediaType: "MOVIE" | "TV",
): UnifiedSearchResult {
  const title = mediaType === "MOVIE" ? result.title : result.name;
  const releaseDate =
    mediaType === "MOVIE" ? result.release_date : result.first_air_date;

  return {
    source: "TMDB",
    externalId: String(result.id),
    mediaType,
    title: title?.trim() || "Untitled",
    releaseDate: releaseDate || null,
    coverUrl: result.poster_path ? `${TMDB_IMAGE_BASE}${result.poster_path}` : null,
    overview: result.overview?.trim() || null,
    genres: (result.genre_ids ?? [])
      .map((id) => TMDB_GENRE_NAMES[id])
      .filter((name): name is string => Boolean(name)),
    // Always null: movies and TV shows get their makers from IMDb's credits instead.
    creator: null,
  };
}

// TMDB sends an empty string for some titles it has no IMDb id for.
const IMDB_ID = /^tt\d+$/;

function movieSeriesName({ title, original_language, belongs_to_collection }: TmdbDetails): string {
  return americanGodzillaName(title, original_language) ?? collectionSeriesName(belongs_to_collection?.name);
}

/** A TMDB details response, normalized like a search result. */
export function normalizeTmdbDetails(
  details: TmdbDetails,
  mediaType: "MOVIE" | "TV",
): UnifiedSearchResult {
  const seasons = details.number_of_seasons ?? 0;
  const imdbId = details.external_ids?.imdb_id ?? "";
  return {
    ...normalizeTmdbResult({ ...details, genre_ids: [] }, mediaType),
    genres: (details.genres ?? []).map((genre) => genre.name),
    imdbId: IMDB_ID.test(imdbId) ? imdbId : null,
    screen: readScreenDetails(details, mediaType),
    ...(mediaType === "MOVIE" ? { seriesName: movieSeriesName(details) } : {}),
    ...(mediaType === "TV" && Number.isInteger(seasons) && seasons > 0 ? { seasonCount: seasons } : {}),
  };
}

export function normalizeRawgResult(game: RawgGame): UnifiedSearchResult {
  return {
    source: "RAWG",
    externalId: String(game.id),
    mediaType: "GAME",
    title: game.name?.trim() || "Untitled",
    releaseDate: game.released || null,
    coverUrl: game.background_image || null,
    overview: null,
    genres: (game.genres ?? []).map((g) => g.name),
    // RAWG's search results don't include the developer, only its separate
    // per-game details endpoint does, so this is always null.
    creator: null,
    availablePlatforms: normalizePlatforms(
      (game.platforms ?? []).map(({ platform }) => platform.name),
    ),
  };
}

/** A RAWG details response: a search result plus description, makers, ESRB rating and Metacritic scores. */
export function normalizeRawgDetails(game: RawgGameDetails): UnifiedSearchResult {
  return {
    ...normalizeRawgResult(game),
    overview: game.description_raw?.trim() || null,
    creator: game.developers?.[0]?.name ?? null,
    publisher: game.publishers?.[0]?.name ?? null,
    esrbRating: toEsrbRating(game.esrb_rating?.name),
    metacriticScore: game.metacritic ?? null,
    metacriticScores: (game.metacritic_platforms ?? []).flatMap(({ metascore, platform }) =>
      platform ? [{ platform: canonicalPlatform(platform.name), score: metascore }] : [],
    ),
  };
}

/** Pulls the first 4-digit year out of free-text date, e.g. "March 1994". */
export function extractYear(dateText: string | undefined): string | null {
  const match = dateText?.match(/\d{4}/);
  return match ? `${match[0]}-01-01` : null;
}

// Open Library's search results are per work, not per edition, so there's
// no ISBN to carry through here; only lookupIsbn (a specific edition)
// returns one. Subjects double as genres: this is also how "Comics",
// "Graphic novels", "Manga", and other book categories surface, as
// free-form tags rather than a fixed taxonomy, the same way every other
// media type's genres already work.
export function normalizeOpenLibrarySearchDoc(doc: OpenLibrarySearchDoc): UnifiedSearchResult {
  return {
    source: "OPENLIBRARY",
    externalId: doc.key.replace(/^\/works\//, ""),
    mediaType: "BOOK",
    title: doc.title?.trim() || "Untitled",
    releaseDate: doc.first_publish_year ? `${doc.first_publish_year}-01-01` : null,
    coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg` : null,
    overview: null,
    genres: pickSubjects(doc.title ?? "", doc.subject ?? []),
    creator: doc.author_name?.[0] ?? null,
    isbn: null,
  };
}

/** An Open Library work, normalized like the search result that points at it. */
export function normalizeOpenLibraryWork(
  workId: string,
  work: OpenLibraryWork,
  authorNames: string[],
): UnifiedSearchResult {
  const description = typeof work.description === "string" ? work.description : work.description?.value;
  // Open Library lists -1 where there is no real cover.
  const coverId = work.covers?.find((id) => id > 0);
  return {
    source: "OPENLIBRARY",
    externalId: workId,
    mediaType: "BOOK",
    title: work.title?.trim() || "Untitled",
    releaseDate: extractYear(work.first_publish_date),
    coverUrl: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` : null,
    overview: description?.trim() || null,
    genres: pickSubjects(work.title ?? "", work.subjects ?? []),
    creator: authorNames[0] ?? null,
    authors: authorNames,
    subtitle: subtitleBeside(work.title, work.subtitle),
    isbn: null,
  };
}

const MAX_SUBTITLE_LENGTH = 40;
const DESCRIBES_THE_BOOK =
  /^((an?|the)\b.*\b)?(novel|novella|memoir|biography|autobiography|thriller|mystery|romance|stories|poems)$/i;

/**
 * A series often has its name as the title and the book's own name as the
 * subtitle ("Batman", "Knightfall"), so both are kept. Subtitles that only
 * describe the book ("A Novel") or run on like a tagline are left out.
 */
export function bookTitle({ title, subtitle }: { title?: string; subtitle?: string }): string {
  const mainTitle = title?.trim() || "Untitled";
  const bookName = subtitle?.trim() ?? "";
  const isUseful = bookName && bookName.length <= MAX_SUBTITLE_LENGTH && !DESCRIBES_THE_BOOK.test(bookName);
  if (mainTitle === "Untitled" || !isUseful || mainTitle.toLowerCase().includes(bookName.toLowerCase())) {
    return mainTitle;
  }
  return `${mainTitle}: ${bookName}`;
}

// "Goosebumps #32" and "Book 4 of the series" say where a book sits, which the series fields hold.
const SERIES_NUMBER = /#\s*\d|\b(?:book|bk|no|number|vol|volume)\b\.?\s*\d/i;

/** The subtitle to keep apart from a title: none that the title already includes, or that only numbers a series. */
function subtitleBeside(title: string | undefined, subtitle: string | undefined): string | null {
  const text = subtitle?.trim().slice(0, MAX_TITLE_LENGTH) ?? "";
  if (!text || SERIES_NUMBER.test(text)) return null;
  return title?.toLowerCase().includes(text.toLowerCase()) ? null : text;
}

/** "Scholastic, Incorporated" is just Scholastic. */
const publisherName = (name: string | undefined) =>
  name?.replace(/,?\s+(?:incorporated|inc\.?|llc|ltd\.?)$/i, "").trim() || null;

export function normalizeOpenLibraryBookData(isbn: string, data: OpenLibraryBookData): UnifiedSearchResult {
  return {
    source: "OPENLIBRARY",
    externalId: data.key?.replace(/^\/books\//, "") || `ISBN-${isbn}`,
    mediaType: "BOOK",
    title: bookTitle(data),
    releaseDate: extractYear(data.publish_date),
    coverUrl: data.cover?.large ?? data.cover?.medium ?? data.cover?.small ?? null,
    overview: null,
    genres: pickSubjects(
      bookTitle(data),
      (data.subjects ?? []).map((subject) => subject.name),
    ),
    creator: data.authors?.[0]?.name ?? null,
    authors: data.authors?.map(({ name }) => name) ?? [],
    subtitle: subtitleBeside(bookTitle(data), data.subtitle),
    isbn,
    publication: {
      publisher: publisherName(data.publishers?.[0]?.name),
      pageCount: positiveInteger(data.number_of_pages) ?? positiveInteger(Number(data.pagination)),
    },
  };
}

// Only ever used to fill in what Open Library is missing for a given ISBN
// (see lookupIsbn), so it produces a full UnifiedSearchResult in its own
// right and is filed under the same "OPENLIBRARY" source bucket: Books
// only has the one provider family from the UI's point of view.
export function normalizeGoogleBooksVolume(isbn: string, info: GoogleBooksVolumeInfo): UnifiedSearchResult {
  return {
    source: "OPENLIBRARY",
    externalId: `ISBN-${isbn}`,
    mediaType: "BOOK",
    title: bookTitle(info),
    releaseDate: extractYear(info.publishedDate),
    coverUrl: bestCoverUrl(info.imageLinks?.thumbnail?.replace(/^http:/, "https:") ?? null),
    overview: info.description?.trim() || null,
    genres: pickSubjects(bookTitle(info), info.categories ?? []),
    creator: info.authors?.[0] ?? null,
    authors: info.authors ?? [],
    subtitle: subtitleBeside(bookTitle(info), info.subtitle),
    isbn,
    publication: {
      publisher: publisherName(info.publisher),
      pageCount: positiveInteger(info.pageCount),
      language: languageCode(info.language),
    },
  };
}

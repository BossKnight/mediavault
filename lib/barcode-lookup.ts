import { withoutEanZero } from "@/lib/barcode-input";
import { paperbackIsbns } from "@/lib/book-barcode";
import { searchMedia } from "@/lib/external-apis";
import { lookupIsbn } from "@/lib/external-apis/openlibrary";
import { UpcLimitError } from "@/lib/external-apis/upcitemdb";
import {
  VERSEDB_LIMIT_MESSAGE,
  VerseDbLimitError,
  lookupVerseDbCode,
  lookupVerseDbVolume,
} from "@/lib/external-apis/versedb";
import { comparableTitle } from "@/lib/comparable-title";
import { matchTitle } from "@/lib/import/match-title";
import { isIsbn } from "@/lib/isbn";
import { readProductName } from "@/lib/product-name";
import { parseVolumeTitle } from "@/lib/volumes";
import type { MediaType, ScannedGame, UnifiedSearchResult } from "@/types/media";

const MINUTE_SECONDS = 60;
const HOUR_SECONDS = 60 * MINUTE_SECONDS;

export interface LookupLimit {
  message: string;
  retryAfterSeconds: number;
}

const UPC_LIMITS: Record<UpcLimitError["period"], LookupLimit> = {
  minute: {
    message: "Too many barcode lookups at once. Wait a minute, then try again.",
    retryAfterSeconds: MINUTE_SECONDS,
  },
  day: {
    message: "Barcode lookups for discs and games have run out for today. Search by title instead.",
    retryAfterSeconds: 24 * HOUR_SECONDS,
  },
};

/** The limit a failed lookup ran into, or null when it failed for another reason. */
export function lookupLimit(error: unknown): LookupLimit | null {
  if (error instanceof UpcLimitError) return UPC_LIMITS[error.period];
  if (error instanceof VerseDbLimitError) return { message: VERSEDB_LIMIT_MESSAGE, retryAfterSeconds: HOUR_SECONDS };
  return null;
}

/**
 * Finds a movie, show or game from its product name, such as "Alien [Blu-ray] [1979]".
 * Games on `platform`, or the one the name gives, come first among those with the same title.
 */
export function searchByProductName(
  productName: string,
  mediaType: MediaType,
  platform?: string | null,
): Promise<UnifiedSearchResult[]> {
  const product = readProductName(productName, mediaType);
  return mediaType === "GAME"
    ? searchMedia(product.title, mediaType, platform ?? product.formats[0])
    : searchMedia(product.title, mediaType);
}

/**
 * What a game's product name says, and whether the first result is surely that
 * game. Many games share a title, and a shop's name can leave out which one it is.
 */
export function readScannedGame(productName: string, results: UnifiedSearchResult[]): ScannedGame {
  const { title, year, formats } = readProductName(productName, "GAME");
  const copies = formats.map((format) => ({ format, edition: null, seasons: [], completeSeries: false }));
  const match = matchTitle({ line: 0, title, mediaType: "GAME", year, copies, isUnsure: false }, results);
  return { title, platform: formats[0] ?? null, isCertain: Boolean(match?.isCertain && match.result === results[0]) };
}

export function searchComicByCode(code: string): Promise<UnifiedSearchResult[]> {
  return lookupVerseDbCode("upc", withoutEanZero(code));
}

/** VerseDB has few graphic novels by ISBN, so Open Library covers the rest. */
async function searchComicByIsbn(isbn: string): Promise<UnifiedSearchResult[]> {
  const issues = await lookupVerseDbCode("isbn", isbn).catch((error: unknown) => {
    console.warn("VerseDB ISBN lookup failed; trying Open Library", error);
    return [];
  });
  if (issues.length > 0) return issues;
  const book = await lookupIsbn(isbn);
  return book ? [{ ...book, mediaType: "COMIC" }] : [];
}

export function searchMangaByCode(code: string): Promise<UnifiedSearchResult[]> {
  return lookupVerseDbVolume("upc", withoutEanZero(code));
}

/**
 * Finds the series and volume a manga's ISBN names. When VerseDB doesn't have
 * the ISBN, the book's own title, such as "Naruto, Vol. 12", leads to the series.
 */
async function searchMangaByIsbn(isbn: string): Promise<UnifiedSearchResult[]> {
  const volumes = await lookupVerseDbVolume("isbn", isbn);
  if (volumes.length > 0) return volumes;
  const book = await lookupIsbn(isbn);
  const named = book && parseVolumeTitle(book.title);
  if (!named) return [];
  const series = await searchMedia(named.series, "MANGA");
  return series
    .filter(({ title }) => comparableTitle(title) === comparableTitle(named.series))
    .map((result) => ({ ...result, volumeNumber: named.volume }));
}

/** Finds the books an older paperback's barcode could be. */
async function searchByPaperbackCode(code: string): Promise<UnifiedSearchResult[]> {
  const books = await Promise.all(paperbackIsbns(code).map(lookupIsbn));
  return books.filter((book) => book !== null);
}

/**
 * Finds what an ISBN names: a book, unless it's being filed as a comic or
 * manga. An older paperback's barcode can stand for several.
 */
export async function searchByIsbn(isbn: string, mediaType?: MediaType): Promise<UnifiedSearchResult[]> {
  if (mediaType === "COMIC") return searchComicByIsbn(isbn);
  if (mediaType === "MANGA") return searchMangaByIsbn(isbn);
  if (!isIsbn(isbn)) return searchByPaperbackCode(isbn);
  const book = await lookupIsbn(isbn);
  return book ? [book] : [];
}

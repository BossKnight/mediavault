import { withoutEanZero } from "@/lib/barcode-input";
import { paperbackBarcodeFormat, paperbackIsbns } from "@/lib/book-barcode";
import { searchMedia } from "@/lib/external-apis";
import { lookupIsbnWithFormat } from "@/lib/external-apis/book-format";
import { UpcLimitError } from "@/lib/external-apis/upcitemdb";
import {
  VerseDbLimitError,
  lookupVerseDbCode,
  lookupVerseDbVolume,
  verseDbLimitMessage,
} from "@/lib/external-apis/versedb";
import { comparableTitle } from "@/lib/comparable-title";
import { isIsbn } from "@/lib/isbn";
import { readProductName } from "@/lib/product-name";
import { findScannedGame } from "@/lib/scanned-game";
import { parseTrailingNumber, parseVolumeTitle } from "@/lib/volumes";
import type { MediaType, UnifiedSearchResult } from "@/types/media";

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
  if (error instanceof VerseDbLimitError) {
    // The scan page needs a time to try again, and the hourly limit is the one usually reached.
    return { message: verseDbLimitMessage(error), retryAfterSeconds: error.retryAfterSeconds ?? HOUR_SECONDS };
  }
  return null;
}

/**
 * Finds a movie, show or game from its product name, such as "Alien [Blu-ray] [1979]".
 * Games on `platform`, or the one the name gives, come first among those with the same title.
 */
export async function searchByProductName(
  productName: string,
  mediaType: MediaType,
  platform?: string | null,
): Promise<UnifiedSearchResult[]> {
  if (mediaType === "GAME") return (await findScannedGame(productName, platform)).results;
  return searchMedia(readProductName(productName, mediaType).title, mediaType);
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
  const book = await lookupIsbnWithFormat(isbn, { mediaType: "COMIC" });
  return book ? [{ ...book, mediaType: "COMIC" }] : [];
}

export function searchMangaByCode(code: string): Promise<UnifiedSearchResult[]> {
  return lookupVerseDbVolume("upc", withoutEanZero(code));
}

/** What a book's title could mean as a manga, likeliest first. The volume is left out when the title doesn't say. */
function readMangaTitle({ title, subtitle }: UnifiedSearchResult): { series: string; volume?: number }[] {
  const named = parseVolumeTitle(title) ?? (subtitle ? parseVolumeTitle(`${title}: ${subtitle}`) : null);
  if (named) return [named];
  const numbered = parseTrailingNumber(title);
  return [...(numbered ? [numbered] : []), { series: title }];
}

const firstWord = (name: string | null | undefined) => comparableTitle(name ?? "").split(" ")[0];

/** Keeps the editions from the book's publisher, or all of them when none is. "VIZ" and "Viz Media" are the same one. */
function fromPublisher(editions: UnifiedSearchResult[], publisher: string | null | undefined): UnifiedSearchResult[] {
  const wanted = firstWord(publisher);
  const matching = wanted ? editions.filter(({ comic }) => firstWord(comic?.publisher) === wanted) : [];
  return matching.length > 0 ? matching : editions;
}

/**
 * Finds the series and volume a manga's ISBN names. When VerseDB doesn't have
 * the ISBN, the book's own title, such as "Naruto, Vol. 12", leads to the series.
 * There is no volume number when the title doesn't give one.
 */
async function searchMangaByIsbn(isbn: string): Promise<UnifiedSearchResult[]> {
  const volumes = await lookupVerseDbVolume("isbn", isbn);
  if (volumes.length > 0) return volumes;
  const book = await lookupIsbnWithFormat(isbn, { mediaType: "MANGA" });
  if (!book) return [];
  for (const { series, volume } of readMangaTitle(book)) {
    const found = await searchMedia(series, "MANGA");
    const editions = found.filter(({ title }) => comparableTitle(title) === comparableTitle(series));
    if (editions.length === 0) continue;
    return fromPublisher(editions, book.publication?.publisher).map((edition) => ({
      ...edition,
      // The book's own record is about this volume, so it beats what the series says.
      knownFormat: book.knownFormat ?? edition.knownFormat,
      ...(volume === undefined ? {} : { volumeNumber: volume }),
    }));
  }
  return [];
}

/** Finds the books an older paperback's barcode could be. */
async function searchByPaperbackCode(code: string): Promise<UnifiedSearchResult[]> {
  const barcodeFormat = paperbackBarcodeFormat(code);
  const books = await Promise.all(
    paperbackIsbns(code).map((isbn) => lookupIsbnWithFormat(isbn, { mediaType: "BOOK", barcodeFormat })),
  );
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
  const book = await lookupIsbnWithFormat(isbn, { mediaType: "BOOK" });
  return book ? [book] : [];
}

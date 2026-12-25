import { withoutEanZero } from "@/lib/barcode-input";
import { searchMedia } from "@/lib/external-apis";
import { lookupIsbn } from "@/lib/external-apis/openlibrary";
import { UpcLimitError } from "@/lib/external-apis/upcitemdb";
import { VERSEDB_LIMIT_MESSAGE, VerseDbLimitError, lookupVerseDbCode } from "@/lib/external-apis/versedb";
import { readProductName } from "@/lib/product-name";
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
  if (error instanceof VerseDbLimitError) return { message: VERSEDB_LIMIT_MESSAGE, retryAfterSeconds: HOUR_SECONDS };
  return null;
}

/** Finds a movie, show or game from its product name, such as "Alien [Blu-ray] [1979]". */
export function searchByProductName(productName: string, mediaType: MediaType): Promise<UnifiedSearchResult[]> {
  return searchMedia(readProductName(productName, mediaType).title, mediaType);
}

export function searchComicByCode(code: string): Promise<UnifiedSearchResult[]> {
  return lookupVerseDbCode("upc", withoutEanZero(code));
}

/** VerseDB has few graphic novels by ISBN, so Open Library covers the rest. */
export async function searchComicByIsbn(isbn: string): Promise<UnifiedSearchResult[]> {
  const issues = await lookupVerseDbCode("isbn", isbn).catch((error: unknown) => {
    console.warn("VerseDB ISBN lookup failed; trying Open Library", error);
    return [];
  });
  if (issues.length > 0) return issues;
  const book = await lookupIsbn(isbn);
  return book ? [{ ...book, mediaType: "COMIC" }] : [];
}

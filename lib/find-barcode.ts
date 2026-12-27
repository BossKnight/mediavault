import { cleanBarcodeInput, isReadableBarcode, withoutEanZero } from "@/lib/barcode-input";
import { lookupLimit, searchByIsbn, searchByProductName, searchComicByCode, searchMangaByCode } from "@/lib/barcode-lookup";
import { bookBarcodeProblem } from "@/lib/book-barcode";
import { lookupUpc } from "@/lib/external-apis/upcitemdb";
import { isIsbn, withSbnZero } from "@/lib/isbn";
import { RATE_LIMITS, type RateLimitRule, consumeRateLimit } from "@/lib/rate-limit";
import { findScannedGame } from "@/lib/scanned-game";
import type { BarcodeMatches, MediaType } from "@/types/media";

export const INCOMPLETE_BARCODE_MESSAGE = "That isn't a complete barcode. Check the digits.";

/** Why a barcode wasn't looked up, as the API answers it. */
export class BarcodeRefusal extends Error {
  constructor(
    message: string,
    public status: number,
    public retryAfterSeconds: number | null = null,
  ) {
    super(message);
    this.name = "BarcodeRefusal";
  }
}

export interface FoundBarcode extends BarcodeMatches {
  // What a disc's or game's barcode is called in shops. Null when nobody knows it.
  productName?: string | null;
}

/** A code from a request's address, in the form it's looked up by. */
export const readBarcodeParam = (code: string | null) => withSbnZero(cleanBarcodeInput(code ?? ""));

async function spendLookup(key: string, rule: RateLimitRule): Promise<void> {
  const { allowed, retryAfterSeconds } = await consumeRateLimit(key, rule);
  if (allowed) return;
  throw new BarcodeRefusal(
    "You've scanned a lot of barcodes recently. Try again later, or search by title.",
    429,
    retryAfterSeconds,
  );
}

async function findProduct(code: string, mediaType: MediaType): Promise<FoundBarcode> {
  const productName = await lookupUpc(code);
  if (!productName) return { results: [], productName };
  if (mediaType === "GAME") return { ...(await findScannedGame(productName)), productName };
  return { results: await searchByProductName(productName, mediaType), productName };
}

async function findTitles(userId: string, code: string, mediaType?: MediaType): Promise<FoundBarcode> {
  if (isIsbn(code) || mediaType === "BOOK") {
    await spendLookup(`isbn:${userId}`, RATE_LIMITS.isbn);
    return { results: await searchByIsbn(code, mediaType) };
  }
  if (!mediaType) {
    throw new BarcodeRefusal(
      "That doesn't look like a book barcode. Pick a type (movie, TV, game, comic, or manga) and try again.",
      400,
    );
  }
  if (mediaType === "COMIC" || mediaType === "MANGA") {
    await spendLookup(`comic:${userId}`, RATE_LIMITS.comic);
    return { results: await (mediaType === "COMIC" ? searchComicByCode : searchMangaByCode)(withoutEanZero(code)) };
  }
  await spendLookup(`barcode:${userId}`, RATE_LIMITS.barcode);
  return findProduct(code, mediaType);
}

/**
 * Why a code can't be looked up, or null when it can. Checked before any lookup, since a
 * misread one would use up one of UPCitemdb's 100 a day. Without a type, only an ISBN can
 * be looked up, which findTitles checks.
 */
function barcodeProblem(code: string, mediaType?: MediaType): string | null {
  if (!mediaType || isIsbn(code)) return null;
  // Its messages say where else on the book to look.
  if (mediaType === "BOOK") return bookBarcodeProblem(code);
  return isReadableBarcode(code, mediaType) ? null : INCOMPLETE_BARCODE_MESSAGE;
}

/**
 * Finds the titles a barcode could be. Throws a BarcodeRefusal when it can't be looked up.
 *
 * An ISBN names a book, unless it's being filed as a comic or manga. With books, an older
 * paperback's UPC and its 5-digit add-on work too, and can return several. Any other code
 * doesn't say what it's on, so `mediaType` is required: comics are looked up by the code
 * itself, and the rest by the product name it resolves to.
 */
export async function findBarcode(userId: string, code: string, mediaType?: MediaType): Promise<FoundBarcode> {
  const problem = barcodeProblem(code, mediaType);
  if (problem) throw new BarcodeRefusal(problem, 400);
  try {
    return await findTitles(userId, code, mediaType);
  } catch (error) {
    if (error instanceof BarcodeRefusal) throw error;
    const limit = lookupLimit(error);
    if (limit) throw new BarcodeRefusal(limit.message, 429);
    console.error("Barcode lookup failed", error);
    throw new BarcodeRefusal("Barcode lookup is temporarily unavailable", 502);
  }
}

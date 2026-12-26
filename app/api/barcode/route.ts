import { NextResponse } from "next/server";
import { lookupLimit, searchByProductName, searchByIsbn, searchComicByCode, searchMangaByCode } from "@/lib/barcode-lookup";
import { getCurrentUserId } from "@/lib/session";
import { consumeRateLimit, RATE_LIMITS, type RateLimitRule } from "@/lib/rate-limit";
import { cleanBarcodeInput, withoutEanZero } from "@/lib/barcode-input";
import { bookBarcodeProblem } from "@/lib/book-barcode";
import { isIsbn, withSbnZero } from "@/lib/isbn";
import { withBooksAddedByTitle } from "@/lib/books-added-by-title";
import { copiesWithBarcode } from "@/lib/owned-copies";
import { lookupUpc } from "@/lib/external-apis/upcitemdb";
import { findScannedGame } from "@/lib/scanned-game";
import type { BarcodeMatches, MediaType } from "@/types/media";

// Accepts the same lowercase `movie|tv|game|book|comic|manga` values as /api/search.
const TYPE_PARAM_MAP: Record<string, MediaType> = {
  movie: "MOVIE",
  tv: "TV",
  game: "GAME",
  book: "BOOK",
  comic: "COMIC",
  manga: "MANGA",
};

/** A 429 once the user is over `rule`, or null while they're within it. */
async function rateLimitResponse(key: string, rule: RateLimitRule): Promise<NextResponse | null> {
  const { allowed, retryAfterSeconds } = await consumeRateLimit(key, rule);
  if (allowed) return null;
  return NextResponse.json(
    { error: "You've scanned a lot of barcodes recently. Try again later, or search by title." },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}

async function searchByUpc(code: string, mediaType: MediaType): Promise<BarcodeMatches> {
  const productName = await lookupUpc(code);
  if (!productName) return { results: [] };
  if (mediaType === "GAME") return findScannedGame(productName);
  return { results: await searchByProductName(productName, mediaType) };
}

function lookupErrorResponse(error: unknown): NextResponse {
  const limit = lookupLimit(error);
  if (limit) return NextResponse.json({ error: limit.message }, { status: 429 });
  console.error("Barcode lookup failed", error);
  return NextResponse.json({ error: "Barcode lookup is temporarily unavailable" }, { status: 502 });
}

/**
 * Resolves a scanned or manually-entered barcode to catalog search results,
 * in the same `{ results: UnifiedSearchResult[] }` shape /api/search
 * returns, so the client feeds the result straight into the existing
 * confirm/save flow, no separate save path needed.
 *
 * An ISBN-13/10 code (`code`) is a book barcode and resolves directly, no
 * `type` needed, unless `type=comic` files it as a graphic
 * novel or `type=manga` as a volume of a series. With `type=book`, an older
 * paperback's UPC and its 5-digit add-on work too, and can return several books. Any other
 * code is a general UPC/EAN, which doesn't encode a media type on its own, so
 * `type` is required: comics are looked up by the code itself, and the rest
 * by the product name it resolves to. A comic's code can return several
 * issues to choose from. A game comes with `game`: what its product name says,
 * and whether the first result is surely it.
 *
 * A book the user added by title comes first, with `ownedEntryId`, so its copy
 * can take the ISBN.
 *
 * A barcode that's on a copy in the vault isn't looked up: `ownedCopies` names
 * those copies instead.
 */
export async function GET(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const code = withSbnZero(cleanBarcodeInput(searchParams.get("code") ?? ""));
  if (!code) {
    return NextResponse.json({ error: "Query parameter 'code' is required" }, { status: 400 });
  }

  const mediaType = TYPE_PARAM_MAP[searchParams.get("type")?.toLowerCase() ?? ""];

  const ownedCopies = await copiesWithBarcode(userId, withoutEanZero(code));
  if (ownedCopies.length > 0) return NextResponse.json({ results: [], ownedCopies });

  const problem = mediaType === "BOOK" ? bookBarcodeProblem(code) : null;
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  try {
    if (isIsbn(code) || mediaType === "BOOK") {
      const limited = await rateLimitResponse(`isbn:${userId}`, RATE_LIMITS.isbn);
      if (limited) return limited;
      const [results] = await withBooksAddedByTitle(userId, [await searchByIsbn(code, mediaType)]);
      return NextResponse.json({ results });
    }

    if (!mediaType) {
      return NextResponse.json(
        { error: "That doesn't look like a book barcode. Pick a type (movie, TV, game, comic, or manga) and try again." },
        { status: 400 },
      );
    }

    if (mediaType === "COMIC" || mediaType === "MANGA") {
      const limited = await rateLimitResponse(`comic:${userId}`, RATE_LIMITS.comic);
      return limited ?? NextResponse.json({ results: await (mediaType === "COMIC" ? searchComicByCode : searchMangaByCode)(code) });
    }

    const limited = await rateLimitResponse(`barcode:${userId}`, RATE_LIMITS.barcode);
    return limited ?? NextResponse.json(await searchByUpc(code, mediaType));
  } catch (error) {
    return lookupErrorResponse(error);
  }
}

import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/session";
import { consumeRateLimit, RATE_LIMITS, type RateLimitRule } from "@/lib/rate-limit";
import { withoutEanZero } from "@/lib/barcode-input";
import { isIsbn } from "@/lib/isbn";
import { lookupIsbn } from "@/lib/external-apis/openlibrary";
import { UpcLimitError, lookupUpc } from "@/lib/external-apis/upcitemdb";
import { VERSEDB_LIMIT_MESSAGE, VerseDbLimitError, lookupVerseDbCode } from "@/lib/external-apis/versedb";
import { searchMedia } from "@/lib/external-apis";
import type { MediaType, UnifiedSearchResult } from "@/types/media";

// Accepts the same lowercase `movie|tv|game|book|comic` values as /api/search.
const TYPE_PARAM_MAP: Record<string, MediaType> = {
  movie: "MOVIE",
  tv: "TV",
  game: "GAME",
  book: "BOOK",
  comic: "COMIC",
};

const UPC_LIMIT_MESSAGES: Record<UpcLimitError["period"], string> = {
  minute: "Too many barcode lookups at once. Wait a minute, then try again.",
  day: "Barcode lookups for discs and games have run out for today. Search by title instead.",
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

async function searchByUpc(code: string, mediaType: MediaType): Promise<UnifiedSearchResult[]> {
  const productName = await lookupUpc(code);
  return productName ? searchMedia(productName, mediaType) : [];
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

function lookupErrorResponse(error: unknown): NextResponse {
  if (error instanceof VerseDbLimitError) {
    return NextResponse.json({ error: VERSEDB_LIMIT_MESSAGE }, { status: 429 });
  }
  if (error instanceof UpcLimitError) {
    return NextResponse.json({ error: UPC_LIMIT_MESSAGES[error.period] }, { status: 429 });
  }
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
 * `type` needed, unless `type=comic` files it as a graphic novel. Any other
 * code is a general UPC/EAN, which doesn't encode a media type on its own, so
 * `type` is required: comics are looked up by the code itself, and the rest
 * by the product name it resolves to. A comic's code can return several
 * issues to choose from.
 */
export async function GET(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code")?.trim();
  if (!code) {
    return NextResponse.json({ error: "Query parameter 'code' is required" }, { status: 400 });
  }

  const mediaType = TYPE_PARAM_MAP[searchParams.get("type")?.toLowerCase() ?? ""];

  try {
    if (isIsbn(code)) {
      const limited = await rateLimitResponse(`isbn:${userId}`, RATE_LIMITS.isbn);
      if (limited) return limited;
      if (mediaType === "COMIC") return NextResponse.json({ results: await searchComicByIsbn(code) });
      const result = await lookupIsbn(code);
      return NextResponse.json({ results: result ? [result] : [] });
    }

    if (!mediaType) {
      return NextResponse.json(
        { error: "That doesn't look like a book barcode. Pick a type (movie, TV, game, or comic) and try again." },
        { status: 400 },
      );
    }

    if (mediaType === "COMIC") {
      const limited = await rateLimitResponse(`comic:${userId}`, RATE_LIMITS.comic);
      return limited ?? NextResponse.json({ results: await lookupVerseDbCode("upc", withoutEanZero(code)) });
    }

    const limited = await rateLimitResponse(`barcode:${userId}`, RATE_LIMITS.barcode);
    return limited ?? NextResponse.json({ results: await searchByUpc(code, mediaType) });
  } catch (error) {
    return lookupErrorResponse(error);
  }
}

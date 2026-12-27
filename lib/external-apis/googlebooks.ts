import { toIsbn13 } from "@/lib/isbn";
import type { UnifiedSearchResult } from "@/types/media";
import { normalizeGoogleBooksVolume } from "./normalize";
import { requestTimeout } from "./request-timeout";
import type { GoogleBooksResponse, GoogleBooksVolumeInfo } from "./types";

const GOOGLE_BOOKS_BASE_URL = "https://www.googleapis.com/books/v1/volumes";

/** Google also returns books that only mention an ISBN. */
const hasIsbn = ({ industryIdentifiers }: GoogleBooksVolumeInfo, isbn: string) =>
  industryIdentifiers?.some(({ identifier }) => toIsbn13(identifier) === toIsbn13(isbn)) ?? false;

/** Fills in what Open Library is missing for an ISBN. */
export async function lookupGoogleBooksByIsbn(isbn: string): Promise<UnifiedSearchResult | null> {
  const info = await fetchGoogleBooksVolume(isbn);
  return info && normalizeGoogleBooksVolume(isbn, info);
}

/**
 * Looks up a single ISBN against Google Books. Open Library stays the primary source since it needs no API key;
 * Google refuses every request without GOOGLE_BOOKS_API_KEY. Returns null on
 * any failure rather than throwing, since the book is still worth having
 * without these details.
 */
export async function fetchGoogleBooksVolume(
  isbn: string,
  // A caller that asks several providers at once passes one limit for all of them.
  signal: AbortSignal = requestTimeout(),
): Promise<GoogleBooksVolumeInfo | null> {
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
  if (!apiKey) return null;
  const url = new URL(GOOGLE_BOOKS_BASE_URL);
  url.searchParams.set("q", `isbn:${isbn}`);
  url.searchParams.set("key", apiKey);

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal,
    // Not cached: Google's API terms only allow caching for as long as the
    // response's cache headers permit, and Next's revalidate ignores them.
    cache: "no-store",
  });
  if (!response.ok) {
    console.warn(`Google Books lookup failed with status ${response.status}`);
    return null;
  }

  const data = (await response.json()) as GoogleBooksResponse;
  return data.items?.map(({ volumeInfo }) => volumeInfo).find((volume) => volume && hasIsbn(volume, isbn)) ?? null;
}

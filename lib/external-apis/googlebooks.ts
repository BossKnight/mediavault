import { toIsbn13 } from "@/lib/isbn";
import type { UnifiedSearchResult } from "@/types/media";
import { normalizeGoogleBooksVolume } from "./normalize";
import type { GoogleBooksResponse, GoogleBooksVolumeInfo } from "./types";

const GOOGLE_BOOKS_BASE_URL = "https://www.googleapis.com/books/v1/volumes";

/** Google also returns books that only mention an ISBN. */
const hasIsbn = ({ industryIdentifiers }: GoogleBooksVolumeInfo, isbn: string) =>
  industryIdentifiers?.some(({ identifier }) => toIsbn13(identifier) === toIsbn13(isbn)) ?? false;

/**
 * Looks up a single ISBN against Google Books, to fill in what Open Library
 * is missing. Open Library stays the primary source since it needs no API key;
 * Google refuses every request without GOOGLE_BOOKS_API_KEY. Returns null on
 * any failure rather than throwing, since the book is still worth having
 * without these details.
 */
export async function lookupGoogleBooksByIsbn(isbn: string): Promise<UnifiedSearchResult | null> {
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
  if (!apiKey) return null;
  const url = new URL(GOOGLE_BOOKS_BASE_URL);
  url.searchParams.set("q", `isbn:${isbn}`);
  url.searchParams.set("key", apiKey);

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    // Not cached: Google's API terms only allow caching for as long as the
    // response's cache headers permit, and Next's revalidate ignores them.
    cache: "no-store",
  });
  if (!response.ok) {
    console.warn(`Google Books lookup failed with status ${response.status}`);
    return null;
  }

  const data = (await response.json()) as GoogleBooksResponse;
  const info = data.items?.map(({ volumeInfo }) => volumeInfo).find((volume) => volume && hasIsbn(volume, isbn));
  return info ? normalizeGoogleBooksVolume(isbn, info) : null;
}

import { fillBlanks, hasBlanks } from "@/lib/blank-details";
import { fillPublication } from "@/lib/publication";
import type { UnifiedSearchResult } from "@/types/media";
import {
  normalizeOpenLibraryBookData,
  normalizeOpenLibrarySearchDoc,
  normalizeOpenLibraryWork,
} from "./normalize";
import { lookupGoogleBooksByIsbn } from "./googlebooks";
import { findOtherEditionCover } from "./openlibrary-covers";
import type {
  OpenLibraryAuthor,
  OpenLibraryBookData,
  OpenLibraryIsbnResponse,
  OpenLibrarySearchResponse,
  OpenLibraryWork,
} from "./types";

const OPEN_LIBRARY_BASE_URL = "https://openlibrary.org";
const MIN_GENERAL_SEARCH_LENGTH = 3;

class OpenLibraryApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "OpenLibraryApiError";
  }
}

/**
 * Searches Open Library by title/author and returns normalized results.
 * No API key required.
 */
export async function searchOpenLibrary(query: string): Promise<UnifiedSearchResult[]> {
  const url = new URL(`${OPEN_LIBRARY_BASE_URL}/search.json`);
  // It refuses a general search this short, but not one for titles, such as "It".
  url.searchParams.set(query.length < MIN_GENERAL_SEARCH_LENGTH ? "title" : "q", query);
  url.searchParams.set("limit", "20");

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    // Open Library asks clients to cache whenever possible. Next only
    // caches 200 responses.
    next: { revalidate: 60 * 60 },
  });

  if (!response.ok) {
    throw new OpenLibraryApiError(
      `Open Library search failed with status ${response.status}`,
      response.status,
    );
  }

  const data = (await response.json()) as OpenLibrarySearchResponse;
  return data.docs.map(normalizeOpenLibrarySearchDoc);
}

/** The edition Open Library has for an ISBN, or null when it has none. */
export async function fetchOpenLibraryEdition(isbn: string, signal?: AbortSignal): Promise<OpenLibraryBookData | null> {
  const url = new URL(`${OPEN_LIBRARY_BASE_URL}/api/books`);
  url.searchParams.set("bibkeys", `ISBN:${isbn}`);
  url.searchParams.set("format", "json");
  url.searchParams.set("jscmd", "data");

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal,
    // An ISBN's edition data almost never changes, so this can live longer
    // than search results.
    next: { revalidate: 24 * 60 * 60 },
  });

  if (!response.ok) {
    throw new OpenLibraryApiError(
      `Open Library ISBN lookup failed with status ${response.status}`,
      response.status,
    );
  }

  const data = (await response.json()) as OpenLibraryIsbnResponse;
  return data[`ISBN:${isbn}`] ?? null;
}

/**
 * Resolves a single ISBN to a book: the barcode-scan lookup path. Open
 * Library is the primary source; when its result has blanks (or it has no
 * edition on file at all), Google Books is queried to fill just those in. A
 * cover neither has comes from another printing of the book. Returns null only
 * if neither provider has anything for this ISBN.
 */
export async function lookupIsbn(isbn: string): Promise<UnifiedSearchResult | null> {
  const bookData = await fetchOpenLibraryEdition(isbn);
  const result = bookData ? normalizeOpenLibraryBookData(isbn, bookData) : null;
  if (result && !hasBlanks(result)) return result;

  const googleResult = await lookupGoogleBooksByIsbn(isbn).catch(() => null);
  if (!result) return googleResult;
  if (!googleResult) return withCover(result);
  return withCover({
    ...result,
    ...fillBlanks(result, googleResult),
    publication: fillPublication(result.publication, googleResult.publication),
  });
}

async function withCover(book: UnifiedSearchResult): Promise<UnifiedSearchResult> {
  if (book.coverUrl) return book;
  try {
    return { ...book, coverUrl: await findOtherEditionCover(book.externalId) };
  } catch (error) {
    console.warn(`Couldn't look for another cover for Open Library ${book.externalId}`, error);
    return book;
  }
}

/**
 * Fetches one work (what a title search returns) by its id, e.g. "OL45804W".
 * The first author's name and usually the year take a request each; if one
 * fails, the work is still returned, just without that detail. Returns null when Open
 * Library has no such work; throws when it can't be reached.
 */
export async function getOpenLibraryWork(workId: string): Promise<UnifiedSearchResult | null> {
  const response = await fetch(`${OPEN_LIBRARY_BASE_URL}/works/${encodeURIComponent(workId)}.json`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new OpenLibraryApiError(
      `Open Library work lookup failed with status ${response.status}`,
      response.status,
    );
  }

  const work = (await response.json()) as OpenLibraryWork;
  const authorKey = work.authors?.[0]?.author?.key;
  // The key goes into a URL, so only an author key of the expected shape is followed.
  const [authorName, firstYear] = await Promise.all([
    authorKey && /^\/authors\/OL\d+A$/.test(authorKey)
      ? getOpenLibraryAuthorName(authorKey).catch(() => null)
      : null,
    work.first_publish_date ? null : getFirstPublishYear(workId).catch(() => null),
  ]);
  const publishedWork = firstYear === null ? work : { ...work, first_publish_date: String(firstYear) };
  return normalizeOpenLibraryWork(workId, publishedWork, authorName);
}

/** Few works have a date of their own. Search works one out from their editions. */
async function getFirstPublishYear(workId: string): Promise<number | null> {
  const url = new URL(`${OPEN_LIBRARY_BASE_URL}/search.json`);
  url.searchParams.set("q", `key:"/works/${workId}"`);
  url.searchParams.set("fields", "key,first_publish_year");
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 24 * 60 * 60 },
  });
  if (!response.ok) return null;
  return ((await response.json()) as OpenLibrarySearchResponse).docs[0]?.first_publish_year ?? null;
}

async function getOpenLibraryAuthorName(authorKey: string): Promise<string | null> {
  const response = await fetch(`${OPEN_LIBRARY_BASE_URL}${authorKey}.json`, {
    headers: { Accept: "application/json" },
    // An author's name is about as stable as data gets.
    next: { revalidate: 24 * 60 * 60 },
  });
  if (!response.ok) return null;
  return ((await response.json()) as OpenLibraryAuthor).name?.trim() || null;
}

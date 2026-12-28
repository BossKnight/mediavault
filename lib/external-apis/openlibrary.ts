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
import { openLibraryHeaders } from "./openlibrary-headers";
import { requestTimeout } from "./request-timeout";
import { withSecondTry } from "./second-try";
import type {
  OpenLibraryAuthor,
  OpenLibraryBookData,
  OpenLibraryEditionRecord,
  OpenLibraryIsbnResponse,
  OpenLibrarySearchResponse,
  OpenLibraryWork,
} from "./types";

const OPEN_LIBRARY_BASE_URL = "https://openlibrary.org";
const MIN_GENERAL_SEARCH_LENGTH = 3;
// Most searches are answered within 3 seconds. Those that take longer have often stalled.
const SECOND_TRY_AFTER_MS = 4000;
// Each author takes a request of its own.
const MAX_AUTHORS_LOADED = 5;

/** It finds nothing for "Goosebumps - Ghost Camp", though that's how it titles the book itself. */
const withoutLoneDashes = (query: string) => query.replace(/\s+[-–—]+\s+/g, " ");

class OpenLibraryApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "OpenLibraryApiError";
  }
}

async function fetchSearch(url: URL, init: RequestInit): Promise<UnifiedSearchResult[]> {
  const response = await fetch(url, { ...init, headers: openLibraryHeaders() });
  if (!response.ok) {
    throw new OpenLibraryApiError(
      `Open Library search failed with status ${response.status}`,
      response.status,
    );
  }

  const data = (await response.json()) as OpenLibrarySearchResponse;
  return data.docs.map(normalizeOpenLibrarySearchDoc);
}

/**
 * Searches Open Library by title/author and returns normalized results.
 * No API key required.
 */
export async function searchOpenLibrary(query: string): Promise<UnifiedSearchResult[]> {
  const url = new URL(`${OPEN_LIBRARY_BASE_URL}/search.json`);
  // It refuses a general search this short, but not one for titles, such as "It".
  url.searchParams.set(query.length < MIN_GENERAL_SEARCH_LENGTH ? "title" : "q", withoutLoneDashes(query));
  url.searchParams.set("limit", "20");

  // One limit for both tries, so that a second try can't make a search take longer.
  const signal = requestTimeout();
  return withSecondTry(
    // Open Library asks clients to cache whenever possible. Next only
    // caches 200 responses.
    () => fetchSearch(url, { signal, next: { revalidate: 60 * 60 } }),
    // Next makes a cached request wait for an identical one that's still running,
    // so a cached second try would hang along with the first.
    () => fetchSearch(url, { signal, cache: "no-store" }),
    SECOND_TRY_AFTER_MS,
  );
}

async function fetchByIsbn<Book>(
  isbn: string,
  detail: "data" | "details",
  // A caller that asks several providers at once passes one limit for all of them.
  signal: AbortSignal = requestTimeout(),
): Promise<Book | null> {
  const url = new URL(`${OPEN_LIBRARY_BASE_URL}/api/books`);
  url.searchParams.set("bibkeys", `ISBN:${isbn}`);
  url.searchParams.set("format", "json");
  url.searchParams.set("jscmd", detail);

  const response = await fetch(url, {
    headers: openLibraryHeaders(),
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

  const data = (await response.json()) as OpenLibraryIsbnResponse<Book>;
  return data[`ISBN:${isbn}`] ?? null;
}

/** The edition Open Library has for an ISBN, or null when it has none. */
export const fetchOpenLibraryEdition = (isbn: string, signal?: AbortSignal) =>
  fetchByIsbn<OpenLibraryBookData>(isbn, "data", signal);

/** The same edition's own record, which names its language, country and translators. */
export async function fetchOpenLibraryEditionRecord(
  isbn: string,
  signal?: AbortSignal,
): Promise<OpenLibraryEditionRecord | null> {
  const book = await fetchByIsbn<{ details?: OpenLibraryEditionRecord }>(isbn, "details", signal);
  return book?.details ?? null;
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
    authors: result.authors?.length ? result.authors : googleResult.authors,
    subtitle: result.subtitle ?? googleResult.subtitle,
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
 * Each author's name and usually the year take a request each; if one
 * fails, the work is still returned, just without that detail. Returns null when Open
 * Library has no such work; throws when it can't be reached.
 */
export async function getOpenLibraryWork(workId: string): Promise<UnifiedSearchResult | null> {
  const response = await fetch(`${OPEN_LIBRARY_BASE_URL}/works/${encodeURIComponent(workId)}.json`, {
    headers: openLibraryHeaders(),
    signal: requestTimeout(),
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
  // The keys go into URLs, so only author keys of the expected shape are followed.
  const authorKeys = (work.authors ?? [])
    .flatMap(({ author }) => author?.key ?? [])
    .filter((key) => /^\/authors\/OL\d+A$/.test(key));
  const [authorNames, firstYear] = await Promise.all([
    Promise.all(authorKeys.slice(0, MAX_AUTHORS_LOADED).map((key) => getOpenLibraryAuthorName(key).catch(() => null))),
    work.first_publish_date ? null : getFirstPublishYear(workId).catch(() => null),
  ]);
  const publishedWork = firstYear === null ? work : { ...work, first_publish_date: String(firstYear) };
  return normalizeOpenLibraryWork(workId, publishedWork, authorNames.flatMap((name) => name ?? []));
}

/** Few works have a date of their own. Search works one out from their editions. */
async function getFirstPublishYear(workId: string): Promise<number | null> {
  const url = new URL(`${OPEN_LIBRARY_BASE_URL}/search.json`);
  url.searchParams.set("q", `key:"/works/${workId}"`);
  url.searchParams.set("fields", "key,first_publish_year");
  const response = await fetch(url, {
    headers: openLibraryHeaders(),
    signal: requestTimeout(),
    next: { revalidate: 24 * 60 * 60 },
  });
  if (!response.ok) return null;
  return ((await response.json()) as OpenLibrarySearchResponse).docs[0]?.first_publish_year ?? null;
}

async function getOpenLibraryAuthorName(authorKey: string): Promise<string | null> {
  const response = await fetch(`${OPEN_LIBRARY_BASE_URL}${authorKey}.json`, {
    headers: openLibraryHeaders(),
    signal: requestTimeout(),
    // An author's name is about as stable as data gets.
    next: { revalidate: 24 * 60 * 60 },
  });
  if (!response.ok) return null;
  return ((await response.json()) as OpenLibraryAuthor).name?.trim() || null;
}

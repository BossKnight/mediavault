import { bookTitle, extractYear } from "./normalize";
import { openLibraryHeaders } from "./openlibrary-headers";
import type { OpenLibraryEdition, OpenLibraryEditionsResponse } from "./types";

const OPEN_LIBRARY_BASE_URL = "https://openlibrary.org";
// The book is worth having without a cover, so a slow answer isn't waited for.
const TIMEOUT_MS = 5000;

async function getJson<T>(path: string): Promise<T | null> {
  const response = await fetch(`${OPEN_LIBRARY_BASE_URL}${path}`, {
    headers: openLibraryHeaders(),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    next: { revalidate: 24 * 60 * 60 },
  });
  return response.ok ? ((await response.json()) as T) : null;
}

const comparable = (edition: OpenLibraryEdition) =>
  bookTitle(edition)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const yearOf = (edition: OpenLibraryEdition) => Number(extractYear(edition.publish_date)?.slice(0, 4) ?? NaN);

// Open Library lists -1 where there is no real cover.
const coverIdOf = (edition: OpenLibraryEdition) => edition.covers?.find((id) => id > 0);

/** How many years apart two printings are. One without a year comes after all that have one. */
function yearsApart(edition: OpenLibraryEdition, other: OpenLibraryEdition): number {
  const years = Math.abs(yearOf(edition) - yearOf(other));
  return Number.isNaN(years) ? Number.MAX_SAFE_INTEGER : years;
}

/**
 * The cover of the closest printing of the same book, for an edition that has
 * none. Open Library sometimes files different books under one work (every
 * Batman book by one author, say), so the full title has to match too.
 */
export async function findOtherEditionCover(editionId: string): Promise<string | null> {
  if (!/^OL\d+M$/.test(editionId)) return null;
  const edition = await getJson<OpenLibraryEdition>(`/books/${editionId}.json`);
  const workKey = edition?.works?.[0]?.key;
  // The key goes into a URL, so only one of the expected shape is followed.
  if (!edition || !workKey || !/^\/works\/OL\d+W$/.test(workKey)) return null;

  const editions = await getJson<OpenLibraryEditionsResponse>(`${workKey}/editions.json?limit=100`);
  const [closest] = (editions?.entries ?? [])
    .filter((other) => coverIdOf(other) && comparable(other) === comparable(edition))
    // An audiobook's cover is square and made for the recording.
    .filter((other) => !/audio|\bcd\b/i.test(other.physical_format ?? ""))
    .sort((first, second) => yearsApart(edition, first) - yearsApart(edition, second));
  return closest ? `https://covers.openlibrary.org/b/id/${coverIdOf(closest)}-L.jpg` : null;
}

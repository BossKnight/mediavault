import { readProviderDate } from "@/lib/publication-date";
import { MAX_PAGE_COUNT, MAX_PUBLISHER_LENGTH, type BookPrinting } from "@/types/media";
import { fetchGoogleBooksVolume } from "./googlebooks";
import { fetchOpenLibraryEdition } from "./openlibrary";

// Someone may be waiting for their book to save.
const TIMEOUT_MS = 6000;

function readPrinting(publisher?: string, pages?: number, date?: string): BookPrinting {
  const isPageCount = pages !== undefined && Number.isInteger(pages) && pages > 0 && pages <= MAX_PAGE_COUNT;
  return {
    publisher: publisher?.trim().slice(0, MAX_PUBLISHER_LENGTH) || null,
    pageCount: isPageCount ? pages : null,
    publicationDate: readProviderDate(date),
  };
}

/** The more exact of two dates, as long as they agree. */
function moreExactDate(date: string | null, other: string | null): string | null {
  if (!date) return other;
  return other?.startsWith(date) ? other : date;
}

/**
 * The publisher, page count and publication date of the printing an ISBN
 * names. Open Library comes first. It often has only the year, so Google Books
 * is asked for a fuller date as well as for whatever is blank. Null when
 * neither has the ISBN; throws when neither could be reached.
 */
export async function lookupPrinting(isbn: string): Promise<BookPrinting | null> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const [openLibrary, google] = await Promise.allSettled([
    fetchOpenLibraryEdition(isbn, signal),
    fetchGoogleBooksVolume(isbn, signal),
  ]);
  const edition = openLibrary.status === "fulfilled" ? openLibrary.value : null;
  const volume = google.status === "fulfilled" ? google.value : null;
  if (openLibrary.status === "rejected" && !volume) throw openLibrary.reason;
  if (!edition && !volume) return null;

  const first = readPrinting(edition?.publishers?.[0]?.name, edition?.number_of_pages, edition?.publish_date);
  const second = readPrinting(volume?.publisher, volume?.pageCount, volume?.publishedDate);
  return {
    publisher: first.publisher ?? second.publisher,
    pageCount: first.pageCount ?? second.pageCount,
    publicationDate: moreExactDate(first.publicationDate, second.publicationDate),
  };
}

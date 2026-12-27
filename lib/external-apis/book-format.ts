import { type BookBinding, formatOfBinding, readBinding } from "@/lib/known-format";
import type { MediaType, UnifiedSearchResult } from "@/types/media";
import { fetchOpenLibraryEditionRecord, lookupIsbn } from "./openlibrary";

// Someone is waiting for their scan, and a format is only worth a short wait.
const FORMAT_TIMEOUT_MS = 3000;

async function findBinding(isbn: string): Promise<BookBinding | null> {
  try {
    const record = await fetchOpenLibraryEditionRecord(isbn, AbortSignal.timeout(FORMAT_TIMEOUT_MS));
    return readBinding(record?.physical_format, record?.physical_dimensions);
  } catch (error) {
    // The book matters more: without a format, the user picks one.
    console.warn(`Couldn't look up the format of ISBN ${isbn}`, error);
    return null;
  }
}

interface FormatOptions {
  mediaType: MediaType;
  // What the barcode itself says, for when the record leaves the format open.
  barcodeFormat?: string;
}

/** An ISBN's book, with its format when the record or the barcode settles it. */
export async function lookupIsbnWithFormat(
  isbn: string,
  { mediaType, barcodeFormat }: FormatOptions,
): Promise<UnifiedSearchResult | null> {
  // Asked together, because the format is in another answer than the title.
  const [book, binding] = await Promise.all([lookupIsbn(isbn), findBinding(isbn)]);
  if (!book) return null;
  const knownFormat = formatOfBinding(binding, mediaType) ?? barcodeFormat;
  return knownFormat ? { ...book, knownFormat } : book;
}

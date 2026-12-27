import { identifiesCopy, isReadableBarcode } from "@/lib/barcode-input";
import { isIsbn, toIsbn13 } from "@/lib/isbn";
import type { MediaType } from "@/types/media";

type WithBarcode = { barcode?: string | null };

/**
 * The ISBN of each of a book's copies. A copy's own barcode comes first. The
 * title's ISBN names one printing, so only one copy can take it: the first
 * without an ISBN, as when an older paperback's barcode isn't an ISBN itself.
 */
export function copyIsbns(titleIsbn: string | null, copies: WithBarcode[]): (string | null)[] {
  const own = copies.map(({ barcode }) => (barcode && isIsbn(barcode) ? barcode : null));
  if (!titleIsbn || own.some((isbn) => isbn && toIsbn13(isbn) === toIsbn13(titleIsbn))) return own;
  const firstWithout = own.indexOf(null);
  return own.map((isbn, index) => (index === firstWithout ? titleIsbn : isbn));
}

/** Whether a code is worth saving on a copy of this type. A comic's needs the digits that name the issue. */
function isUsableBarcode(code: string, mediaType: MediaType): boolean {
  if (mediaType !== "GAME" && isIsbn(code)) return true;
  return isReadableBarcode(code, mediaType) && identifiesCopy(code, mediaType);
}

/** A number typed as a book's ISBN, or a comic's or game's barcode, that can't be one. A barcode saved before is left alone. */
export function findInvalidBarcode(
  copies: WithBarcode[],
  stored: WithBarcode[],
  mediaType: "BOOK" | "COMIC" | "GAME",
): string | undefined {
  const known = new Set(stored.map(({ barcode }) => barcode));
  return copies
    .flatMap(({ barcode }) => barcode ?? [])
    .find((barcode) => !known.has(barcode) && !isUsableBarcode(barcode, mediaType));
}

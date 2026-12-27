// Pure helpers for the barcode manual-entry path. Kept separate from
// barcode-scanner-panel.tsx so the actual logic (what counts as a
// complete code, how the recent-codes list is maintained) is unit
// tested directly, instead of only indirectly through the component.

import { isIsbn, isValidIsbn10 } from "@/lib/isbn";
import { hasPublisher, type MediaType } from "@/types/media";

// An ISBN's barcode with a 5-digit price beside it.
const ISBN_WITH_PRICE = /^97[89]\d{15}$/;

/** Strips everything but digits and the ISBN-10 check character "X", and the price beside an ISBN. */
export function cleanBarcodeInput(raw: string): string {
  const code = raw.replace(/[^0-9Xx]/g, "").toUpperCase();
  return ISBN_WITH_PRICE.test(code) ? code.slice(0, 13) : code;
}

// The lengths a real, complete barcode actually comes in: ISBN-10, EAN-8,
// UPC-A, and ISBN-13/EAN-13. A pasted code at one of these lengths is ready
// to look up without waiting for an explicit submit: this is what makes
// manual entry fast enough to be the primary path rather than a fallback.
const COMPLETE_LENGTHS = new Set([8, 10, 12, 13]);

// A comic's barcode (and an older manga's or paperback's) carries a second, smaller one that names
// the issue or book: 5 digits, or 2 on older comics. A UPC-A is 12 digits, an EAN-13 is 13.
const ADD_ON_COMPLETE_LENGTHS = new Set([...COMPLETE_LENGTHS, 14, 15, 17, 18]);
const ADD_ON_FULL_LENGTHS = new Set([17, 18]);

const canHaveAddOn = (mediaType: MediaType) => hasPublisher(mediaType) || mediaType === "BOOK";

export function isCompleteBarcodeLength(code: string, mediaType: MediaType): boolean {
  return (canHaveAddOn(mediaType) ? ADD_ON_COMPLETE_LENGTHS : COMPLETE_LENGTHS).has(code.length);
}

/**
 * Drops the leading zero of an EAN-13, which is how some scanners report a
 * 12-digit UPC-A. Comic databases store the UPC-A, with any add-on after it.
 */
export function withoutEanZero(code: string): string {
  return code.startsWith("0") && (code.length === 13 || code.length === 18) ? code.slice(1) : code;
}

/**
 * Whether a code still being typed looks finished. Length isn't enough: the
 * first 8 digits of a 12-digit barcode are as long as an EAN-8, and looking
 * those up wastes one of UPCitemdb's 100 free lookups a day. The check digit
 * rules out about nine in ten of those partial codes. A comic's or book's 12 digits
 * may still have the add-on to come, so only the full code counts.
 */
export function isFinishedBarcode(code: string, mediaType: MediaType): boolean {
  if (canHaveAddOn(mediaType)) return ADD_ON_FULL_LENGTHS.has(code.length) || isIsbn(code);
  if (code.length === 10) return isValidIsbn10(code);
  return isCompleteBarcodeLength(code, mediaType) && hasValidEanCheckDigit(code);
}

// EAN-8, UPC-A and EAN-13 share one checksum: weights alternate 1 and 3,
// counted from the right.
function hasValidEanCheckDigit(code: string): boolean {
  if (!/^\d+$/.test(code)) return false;
  const weightedSum = [...code]
    .reverse()
    .reduce((sum, digit, index) => sum + Number(digit) * (index % 2 === 0 ? 1 : 3), 0);
  return weightedSum % 10 === 0;
}

/** Which service knows a barcode: books, graphic novels and manga by ISBN, comics by issue, and the rest by product name. */
export type BarcodeKind = "isbn" | "comic" | "product";

export function barcodeKind(code: string, mediaType: MediaType): BarcodeKind {
  // An older paperback's barcode is turned into its ISBN.
  if (isIsbn(code) || mediaType === "BOOK") return "isbn";
  return hasPublisher(mediaType) ? "comic" : "product";
}

/**
 * Whether a barcode tells one copy apart from others, so it's worth keeping on
 * it. A comic's main barcode is the same on every issue, and only its add-on
 * names one. A manga copy holds many volumes, each with its own barcode.
 */
export function identifiesCopy(code: string, mediaType: MediaType): boolean {
  if (mediaType === "MANGA") return false;
  return mediaType !== "COMIC" || isIsbn(code) || code.length > 13;
}

/** Whether a scanned code was read whole. A UPC-E's 8 digits can't be checked the way the others can. */
export function isReadableBarcode(code: string, mediaType: MediaType): boolean {
  if (code.length === 10) return isValidIsbn10(code);
  if (!/^\d+$/.test(code) || !isCompleteBarcodeLength(code, mediaType)) return false;
  if (code.length === 8) return true;
  // 14 and 17 digits are a UPC-A with its add-on. Anything else past 13 is an EAN-13 with one.
  const addOnLength = [14, 17].includes(code.length) ? code.length - 12 : Math.max(0, code.length - 13);
  return hasValidEanCheckDigit(code.slice(0, code.length - addOnLength));
}

/** Moves `code` to the front of the recent-codes list, deduped and capped. */
export function withRecentCode(current: string[], code: string, max = 5): string[] {
  return [code, ...current.filter((existing) => existing !== code)].slice(0, max);
}

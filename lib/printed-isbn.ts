import { cleanBarcodeInput } from "@/lib/barcode-input";
import { isIsbn, withSbnZero } from "@/lib/isbn";

// "ISBN", or the "SBN" of books from before 1970 or so. The S is often misread as a 5, and the I as a 1 or l.
const LABELLED_NUMBER = /[S5]BN(?:[-\s]?1[03](?=\s*:|\s+[\dOIl]))?[\s:#.]*([\dOIl][\dOIl\s-]{7,20}[\dOIlXx])(.*)/gi;
const EBOOK = /^[\s(]*(?:e-?book|e-?pub|electronic|digital|pdf|kindle)/i;

const withDigits = (text: string) => text.replace(/O/gi, "0").replace(/[Il]/g, "1");

/**
 * The ISBN in text read from a copyright page. Only a number labelled ISBN or
 * SBN counts, since those pages have other numbers too, and its check digit has
 * to be right, which rules out one misread digit. An ebook's is passed over.
 */
export function findPrintedIsbn(text: string): string | null {
  for (const [, number = "", rest = ""] of text.matchAll(LABELLED_NUMBER)) {
    const isbn = withSbnZero(cleanBarcodeInput(withDigits(number)));
    if (isIsbn(isbn) && !EBOOK.test(rest)) return isbn;
  }
  return null;
}

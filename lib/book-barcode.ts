import { withoutEanZero } from "@/lib/barcode-input";
import { isIsbn, toIsbn13 } from "@/lib/isbn";

/**
 * The ISBN prefixes each publisher's shop barcodes stand for, by the barcode's
 * first 6 digits. No official list exists. These are the pairs LibraryThing
 * publishes (wiki.librarything.com/index.php/ISBN), which Alexandria and
 * NeverTooManyBooks also use. A wrong pair makes a valid ISBN for some other
 * book, so only add one checked against a real book.
 */
const ISBN_PREFIXES: Record<string, string[]> = {
  "014794": ["0804"],
  "018926": ["0445"],
  "027778": ["0449"],
  "037145": ["0765", "0812"],
  "042799": ["0785"],
  "043144": ["0688"],
  "044903": ["0312"],
  "045863": ["0517"],
  "046594": ["0064", "0694"],
  "047132": ["0152"],
  "050694": ["0345"],
  "051487": ["0816"],
  "051488": ["0140"],
  "060771": ["0002"],
  "065373": ["0373"],
  "070992": ["0523"],
  "070993": ["0446"],
  "070999": ["0345"],
  "071001": ["0380"],
  "071009": ["0440"],
  "071125": ["0886"],
  "071136": ["0451"],
  "071149": ["0451"],
  "071152": ["0515"],
  "071162": ["0451"],
  "071268": ["0821"],
  "071831": ["0425"],
  "071842": ["0843"],
  "072742": ["0441"],
  "076714": ["0671", "0743"],
  "076783": ["0553"],
  "076814": ["0449"],
  "077434": ["0743"],
  "078021": ["0872"],
  "079808": ["0394"],
  "090129": ["0679"],
  "099455": ["0061"],
  "099769": ["0451"],
  "645573": ["1595"],
};

const OTHER_WAYS_IN =
  "Look for a barcode that starts with 978 or 979 inside the front cover, or type the ISBN printed by the barcode or on the copyright page.";

/** Whether a code is a shop's barcode without its add-on: on a book, only the publisher and the price. */
export const isShopBarcode = (code: string): boolean => /^\d{12}$/.test(withoutEanZero(code));

/**
 * The ISBN-13s an older paperback's barcode could stand for. Its 12 digits name
 * the publisher, and the 5 beside them are the ISBN's next digits. A publisher
 * can have several ISBN prefixes, so there can be several.
 */
export function paperbackIsbns(code: string): string[] {
  const digits = withoutEanZero(code);
  if (!/^\d{17}$/.test(digits)) return [];
  const addOn = digits.slice(12);
  // toIsbn13 replaces the tenth character, an ISBN-10's own check digit.
  return (ISBN_PREFIXES[digits.slice(0, 6)] ?? []).map((prefix) => toIsbn13(`${prefix}${addOn}0`));
}

// Bantam and Berkley. Every book checked with these barcodes was mass market. Other
// publishers used the same kind of barcode on larger paperbacks, so only add one that was checked.
const MASS_MARKET_BARCODES = ["076783", "071831"];

/** The format an older paperback's barcode gives away, or undefined when its publisher sold several. */
export function paperbackBarcodeFormat(code: string): string | undefined {
  const isMassMarket = MASS_MARKET_BARCODES.includes(withoutEanZero(code).slice(0, 6));
  return isMassMarket ? "Mass Market Paperback" : undefined;
}

/** Why a barcode can't name a book, and what to do instead. Null when it can. */
export function bookBarcodeProblem(code: string): string | null {
  if (isIsbn(code) || paperbackIsbns(code).length > 0) return null;
  if (isShopBarcode(code)) {
    return `This barcode only gives the publisher and price. Include the 5 small digits beside it. No small digits? ${OTHER_WAYS_IN}`;
  }
  if (/^\d{17}$/.test(withoutEanZero(code))) return `We don't know this barcode's publisher. ${OTHER_WAYS_IN}`;
  return `That isn't a book's ISBN. ${OTHER_WAYS_IN}`;
}

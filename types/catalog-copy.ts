// The copies of a title, with their photos and boxes.

/** What belongs to one printing of a book, rather than to the book itself. */
export interface BookPrinting {
  publisher: string | null;
  pageCount: number | null;
  // As much as is known: "2009", "2009-03" or "2009-03-05".
  publicationDate: string | null;
  // One of BOOK_COUNTRIES and of BOOK_LANGUAGES (lib/book-origin.ts).
  country: string | null;
  language: string | null;
  translators: string[];
}

export type Completeness = "LOOSE" | "CIB" | "NEW";

/** What sets one copy of a game apart from another. */
export interface GameCopyDetails {
  completeness: Completeness | null;
  hasBox: boolean;
  hasManual: boolean;
  // One of GAME_REGIONS (lib/game-copy.ts).
  region: string | null;
}

/** One physical copy of an entry's title. */
export interface CatalogCopy extends Partial<BookPrinting>, Partial<GameCopyDetails> {
  // null for a copy read from an entry saved before copies existed; it
  // gets an id when the entry is next saved.
  id: string | null;
  format: string | null;
  edition: string | null;
  seasons: number[];
  completeSeries: boolean;
  // Manga only.
  volumes?: number[];
  // Comics only. null for the standard cover.
  variantName?: string | null;
  variantCoverUrl?: string | null;
  variantLetter?: string | null;
  // What it was scanned by, or for a game, what was typed. null when not recorded.
  barcode?: string | null;
  // Books only: from its barcode, or the title's own ISBN.
  isbn?: string | null;
}

/** The most photos one entry can hold. */
export const MAX_PHOTOS = 10;

/** A photo the user added to an entry. */
export interface CatalogPhoto {
  id: string;
  // Only opens for the photo's owner.
  url: string;
}

/** The real box front of a game on one platform. */
export interface GameBox {
  platform: string;
  url: string;
  // Its width over its height. Null until it has been measured.
  shape: number | null;
}

/** A box a game's cover can be changed to. */
export interface ChoosableBox extends GameBox {
  id: string;
  // Where it was sold, if known.
  region: string | null;
  isShown: boolean;
}

export interface BoxChoices {
  platform: string;
  // Best match first.
  boxes: ChoosableBox[];
}

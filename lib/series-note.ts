export interface SeriesNote {
  // The title without the note.
  ownTitle: string;
  seriesName: string;
  number: number;
}

const NUMBER = String.raw`(?<number>\d{1,3}(?:\.\d+)?)`;
const BOOK_NUMBER = String.raw`(?:,?\s*#|,?\s+(?:book|no\.?|number)\s*#?)\s*${NUMBER}`;
const ANY_NUMBER = String.raw`(?:,?\s*#|,?\s+(?:book|no\.?|number|vol\.?|volume)\s*#?)\s*${NUMBER}`;
// Outside brackets "Volume 2" is left alone, since it's often part of a textbook's own title.
const IN_BRACKETS = new RegExp(String.raw`^(?<own>.+?)\s*[([](?<name>[^()[\]]+?)${ANY_NUMBER}\s*[)\]]$`, "i");
const AT_THE_END = new RegExp(String.raw`^(?<own>.+)(?::|\s[-–—])\s+(?<name>[^:]+?)${BOOK_NUMBER}$`, "i");
const AT_THE_START = new RegExp(String.raw`^(?<name>[^:]+?)${BOOK_NUMBER}\s*(?::|[-–—])\s*(?<own>.+)$`, "i");

const DESCRIBES_THE_PRINTING = /\b(?:edition|paperback|hardcover|printing|reprint)\b/i;

/**
 * Reads the series and number a provider or the user wrote into a title, such
 * as "Leviathan Wakes (The Expanse, Book 1)" or "The Barking Ghost: Goosebumps #32".
 */
export function readSeriesNote(title: string): SeriesNote | null {
  const match = [IN_BRACKETS, AT_THE_END, AT_THE_START]
    .map((pattern) => title.trim().match(pattern))
    .find((found) => found !== null);
  const { own = "", name = "", number } = match?.groups ?? {};
  const seriesName = name.trim().replace(/\s+series$/i, "");
  if (!number || !/\p{L}/u.test(seriesName) || DESCRIBES_THE_PRINTING.test(seriesName)) return null;
  return { ownTitle: own.trim(), seriesName, number: Number(number) };
}

import { comparableTitle } from "@/lib/comparable-title";
import { GOOSEBUMPS_LINES } from "@/lib/goosebumps-books";
import type { TitleSeries } from "@/lib/movie-series";

const LINE = String.raw`(?:(?<yourself>give yourself goosebumps)|(?<classic>classic )?goosebumps(?: series)?(?<line> 2000| horrorland| hall of horrors| most wanted| slappy ?world)?)(?<special>:? special edition)?`;
// A bare number only counts at the end, so "Goosebumps 12 Tales" keeps its 12.
const NUMBER = String.raw`(?:,?\s*(?:#|no\.?|number|book)\s*#?\s*(?<number>\d+)|\s+(?<bareNumber>\d+)(?=\s*(?:[:)\]–—-]|$)))`;
const AT_THE_START = new RegExp(String.raw`^${LINE}\b${NUMBER}?[\s:.–—-]*`, "i");
const AT_THE_END = new RegExp(String.raw`(?:\s*[:,]|\s+[-–—])\s*${LINE}\b${NUMBER}?$`, "i");
const NUMBERED_AT_THE_END = new RegExp(String.raw`\s+${LINE}\b${NUMBER}$`, "i");
const IN_BRACKETS = new RegExp(String.raw`\s*[([]${LINE}\b${NUMBER}?\s*[)\]]`, "i");
const BRACKETED_NOTE = /\s*[([][^)\]]*[)\]]/g;

const ROMAN_NUMERALS: Record<string, string> = { ii: "2", iii: "3", iv: "4" };

/** Spacing and numerals vary: "Baby-Sitter" and "Babysitter" are one book, and so are "Mask 2" and "Mask II". */
const titleKey = (title: string) =>
  comparableTitle(title)
    .split(" ")
    .map((word) => ROMAN_NUMERALS[word] ?? word)
    .join("");

const LINES = GOOSEBUMPS_LINES.map((line, index) => ({
  ...line,
  start: GOOSEBUMPS_LINES.slice(0, index).reduce((count, { titles }) => count + titles.length, 0),
}));
const PLACES = new Map(
  LINES.flatMap(({ name, titles, start }) =>
    titles.map((title, index) => [titleKey(title), { order: start + index + 1, numberLabel: `${name} #${index + 1}` }]),
  ),
);
const END_OF_ALL = PLACES.size + 1;

interface GoosebumpsNote {
  ownTitle: string;
  // Null when the title only says "Goosebumps", which any line's books can.
  lineName: string | null;
  number: number | null;
}

function readLineName({ yourself, line, special }: Record<string, string | undefined>): string | null {
  if (!yourself && !line) return null;
  const words = comparableTitle(line ?? "").replace(" ", "");
  const name = yourself ? "Give Yourself Goosebumps" : LINES.find((known) => titleKey(known.name).endsWith(words))?.name;
  return special ? `${name} Special Edition` : (name ?? null);
}

/** Splits "The Barking Ghost: Goosebumps #32" into the book's own title, its line of books and its number. */
function readGoosebumpsNote(title: string): GoosebumpsNote | null {
  const trimmed = title.trim();
  const match = [IN_BRACKETS, AT_THE_END, NUMBERED_AT_THE_END, AT_THE_START]
    .map((pattern) => trimmed.match(pattern))
    .find((found) => found !== null);
  if (!match?.groups) return null;
  const { number, bareNumber, classic } = match.groups;
  const digits = number ?? bareNumber;
  return {
    ownTitle: trimmed.replace(match[0], "").trim(),
    lineName: readLineName(match.groups),
    // Classic Goosebumps are reprints with numbers of their own.
    number: digits && !classic ? Number(digits) : null,
  };
}

/** The count of books up to the end of a line, with its special editions. */
function endOf(lineName: string): number {
  const { start, titles } = LINES.findLast(({ name }) => name === lineName || name === `${lineName} Special Edition`)!;
  return start + titles.length;
}

/** Where a book goes when its title isn't listed: by its number if it has one, otherwise after its line's numbered books. */
function unlistedPlace({ lineName, number }: GoosebumpsNote): Pick<TitleSeries, "order" | "numberLabel"> {
  const line = LINES.find(({ name }) => name === (lineName ?? "Goosebumps"))!;
  if (!number) return { order: lineName ? endOf(line.name) + 0.9 : END_OF_ALL };
  // Between this line's listed books and the next line's first, numbered ones come before those without a number.
  const isListedNumber = number <= line.titles.length;
  return {
    order: isListedNumber ? line.start + number : endOf(line.name) + Math.min(number, 899) / 1000,
    numberLabel: `${line.name} #${number}`,
  };
}

/**
 * An R.L. Stine book's place among the Goosebumps books, each line by number.
 * A listed title wins over the line or number written beside it, which can be
 * wrong. Null when it isn't a Goosebumps book.
 */
export function automaticGoosebumpsSeries(title: string): TitleSeries | null {
  const note = readGoosebumpsNote(title);
  const place = PLACES.get(titleKey((note?.ownTitle ?? title).replace(BRACKETED_NOTE, "")));
  if (!place && !note) return null;
  return { name: "Goosebumps", filedUnder: "Goosebumps", followsMainFilms: false, ...(place ?? unlistedPlace(note!)) };
}

/** The title without its series, kept whole when the book has no number to show in its place. */
export function goosebumpsOwnTitle(title: string): string {
  const ownTitle = readGoosebumpsNote(title)?.ownTitle;
  return ownTitle && automaticGoosebumpsSeries(title)?.numberLabel ? ownTitle : title;
}

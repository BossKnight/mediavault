import { type MediaType, type UnifiedSearchResult, hasPublisher } from "@/types/media";

/** What a book's record says about its binding. "Paperback" alone doesn't say which of the two sizes it is. */
export type BookBinding = "Hardcover" | "Paperback" | "Trade Paperback" | "Mass Market Paperback" | "Audiobook";

const CENTIMETERS_PER_INCH = 2.54;
// Mass market books are about 4.2 x 6.9 inches. "Premium" ones are 7.5 inches tall, so
// anything between the two limits could be either and stays undecided.
const MASS_MARKET_MAX_HEIGHT = 7.1;
const MASS_MARKET_MAX_WIDTH = 4.4;
const TRADE_MIN_HEIGHT = 7.6;

/** A book's longer sides in inches, such as [7, 4.2] for "7 x 4.2 x 1.2 inches". Empty without a known unit. */
function readSidesInInches(dimensions: string | undefined): number[] {
  const unit = dimensions?.match(/\b(inches|centimeters)\b/i)?.[1]?.toLowerCase();
  if (!dimensions || !unit) return [];
  const divisor = unit === "centimeters" ? CENTIMETERS_PER_INCH : 1;
  // Sorted because records don't agree on which side comes first. The thickness is always the smallest.
  return [...dimensions.matchAll(/\d+(?:\.\d+)?/g)].map(([side]) => Number(side) / divisor).sort((a, b) => b - a);
}

function paperbackBySize(dimensions: string | undefined): BookBinding {
  const [height, width] = readSidesInInches(dimensions);
  if (height && height >= TRADE_MIN_HEIGHT) return "Trade Paperback";
  // The width is required too: a small square gift book is just as short.
  const isPocketSize = height && width && height <= MASS_MARKET_MAX_HEIGHT && width <= MASS_MARKET_MAX_WIDTH;
  return isPocketSize ? "Mass Market Paperback" : "Paperback";
}

/** The binding an Open Library record names, or null when it names none the app knows. */
export function readBinding(physicalFormat: string | undefined, dimensions?: string): BookBinding | null {
  const format = physicalFormat?.trim().toLowerCase() ?? "";
  if (/\baudio/.test(format)) return "Audiobook";
  if (/^(hardcover|hardback|hard cover)$/.test(format)) return "Hardcover";
  if (/^mass[ -]market/.test(format)) return "Mass Market Paperback";
  if (/^trade paperback$/.test(format)) return "Trade Paperback";
  return /^(paperback|softcover)$/.test(format) ? paperbackBySize(dimensions) : null;
}

const isPaperback = (binding: BookBinding) => /Paperback$/.test(binding);

/** The app's format for a binding, or undefined when the binding leaves more than one possible. */
export function formatOfBinding(binding: BookBinding | null, mediaType: MediaType): string | undefined {
  if (!binding) return undefined;
  if (mediaType === "BOOK") {
    // Most records say only "paperback", even for mass market books, so that settles nothing.
    if (binding === "Paperback") return undefined;
    return binding === "Trade Paperback" ? "Paperback" : binding;
  }
  if (binding === "Hardcover") return binding;
  // Comics and manga each have one paperback format, so the size doesn't matter.
  if (!isPaperback(binding)) return undefined;
  return mediaType === "COMIC" ? "Trade paperback" : "Paperback";
}

const SINGLE_ISSUE_TYPES = ["regular_series", "limited_series", "one_shot"];

interface VerseDbSeriesFormat {
  name: string;
  format?: string | null;
  publication_type?: string | null;
}

/** A comic's format from its VerseDB series, or undefined when VerseDB doesn't settle it. */
export function comicFormat({ name, format, publication_type }: VerseDbSeriesFormat): string | undefined {
  // VerseDB calls small paperback collections omnibuses too, so the word alone doesn't tell.
  if (/\bomnibus\b/i.test(name)) return undefined;
  if (format === "Hardcover") return "Hardcover";
  if (format === "TPB") return "Trade paperback";
  // "Standard" is also what collections of an unknown binding are given.
  const isSingleIssue = format === "Standard" && SINGLE_ISSUE_TYPES.includes(publication_type ?? "");
  return isSingleIssue ? "Single issue" : undefined;
}

/** A manga's format from its VerseDB series, or undefined when VerseDB doesn't settle it. */
export function mangaFormat({ name, format }: VerseDbSeriesFormat): string | undefined {
  // VerseDB gives a box set the binding of the books inside it.
  if (/\bbox(?:ed)? set\b/i.test(name)) return "Box set";
  if (format === "Hardcover") return "Hardcover";
  return format === "TPB" ? "Paperback" : undefined;
}

/** Books, comics and manga are looked up as one printing, which can say what format it is. */
export const hasKnownFormat = (mediaType: MediaType) => mediaType === "BOOK" || hasPublisher(mediaType);

/**
 * The format to choose for the user when they pick this title, or null to leave it to them.
 * One they own already gets none: a format that disagrees with their copy's would add a
 * second copy instead of joining it.
 */
export function formatToPreselect({ knownFormat, ownedEntryId, saved }: UnifiedSearchResult): string | null {
  const isOwned = Boolean(ownedEntryId) || (saved?.ownership === "OWNED" && !saved.isByTitle);
  return isOwned ? null : (knownFormat ?? null);
}

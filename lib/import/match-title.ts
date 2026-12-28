import { comparableTitle, squashedTitle, withoutYear } from "@/lib/comparable-title";
import { editionTitles, spelledOutEdition } from "@/lib/platform-editions";
import { withJapanesePlatforms } from "@/lib/platforms";
import type { UnifiedSearchResult } from "@/types/media";
import type { ImportRow } from "./parse-list";

export interface TitleMatch {
  result: UnifiedSearchResult;
  // Whether it's safe to add without the user looking at it.
  isCertain: boolean;
}

const releaseYear = ({ releaseDate }: UnifiedSearchResult) => (releaseDate ? Number(releaseDate.slice(0, 4)) : null);

function isOnRowPlatform(result: UnifiedSearchResult, row: ImportRow): boolean {
  const released = withJapanesePlatforms(result.availablePlatforms ?? []).map((platform) => platform.toLowerCase());
  if (!released.length) return true;
  return row.copies.every(({ format }) => !format || released.includes(format.toLowerCase()));
}

/** A version named after the row's platform, when the row only gives the game's own title. */
function findPlatformEdition(row: ImportRow, results: UnifiedSearchResult[]): UnifiedSearchResult | undefined {
  if (row.mediaType !== "GAME") return undefined;
  const wanted = new Set(row.copies.flatMap(({ format }) => (format ? [...editionTitles(row.title, format)] : [])));
  return results.find((result) => wanted.has(squashedTitle(result.title)) && isOnRowPlatform(result, row));
}

/**
 * Picks the search result a row means. It's only certain when exactly one
 * result has the same title and fits the row's year and platform: a remake
 * shares its title with the original, and a spine doesn't say which it is.
 * A game with a version made for the row's platform isn't certain either, since
 * lists and shops often leave that part of the title out.
 * An adult title is never certain, in case it only shares its name.
 */
export function matchTitle(row: ImportRow, results: UnifiedSearchResult[]): TitleMatch | null {
  const edition = findPlatformEdition(row, results);
  if (edition) return { result: edition, isCertain: false };

  const spellings = row.mediaType === "GAME" ? [row.title, spelledOutEdition(row.title)] : [row.title];
  const wanted = spellings.map(comparableTitle);
  // RAWG adds the year to a title that several games share, which a box doesn't print.
  // The list's own title keeps its year, since that says which game is meant.
  const sameTitle = results.filter(({ title }) =>
    [title, withoutYear(title)].some((name) => wanted.includes(comparableTitle(name))),
  );
  const fitting = sameTitle.filter((result) => {
    const year = releaseYear(result);
    // Regions release a year apart, and catalogs pick different ones.
    const fitsYear = row.year === null || (year !== null && Math.abs(year - row.year) <= 1);
    return fitsYear && isOnRowPlatform(result, row);
  });

  const result = fitting[0] ?? sameTitle[0] ?? results[0];
  return result ? { result, isCertain: fitting.length === 1 && !row.isUnsure && !result.isAdult } : null;
}

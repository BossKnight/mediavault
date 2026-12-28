import { comparableTitle, withoutYear } from "@/lib/comparable-title";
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

/**
 * Picks the search result a row means. It's only certain when exactly one
 * result has the same title and fits the row's year and platform: a remake
 * shares its title with the original, and a spine doesn't say which it is.
 * An adult title is never certain, in case it only shares its name.
 */
export function matchTitle(row: ImportRow, results: UnifiedSearchResult[]): TitleMatch | null {
  const wanted = comparableTitle(row.title);
  // RAWG adds the year to a title that several games share, which a box doesn't print.
  // The list's own title keeps its year, since that says which game is meant.
  const sameTitle = results.filter(({ title }) =>
    [title, withoutYear(title)].some((name) => comparableTitle(name) === wanted),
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

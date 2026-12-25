import { canonicalPlatform } from "@/lib/platforms";
import type { UnifiedSearchResult } from "@/types/media";
import type { ImportRow } from "./parse-list";

export interface TitleMatch {
  result: UnifiedSearchResult;
  // Whether it's safe to add without the user looking at it.
  isCertain: boolean;
}

/** Ignores what spines and catalogs write differently: case, accents, punctuation and articles. */
function comparableTitle(title: string): string {
  return title
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/^(.*), (the|a|an)$/, "$2 $1")
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/^(the|a|an) (?=.)/, "");
}

const releaseYear = ({ releaseDate }: UnifiedSearchResult) => (releaseDate ? Number(releaseDate.slice(0, 4)) : null);

function isOnRowPlatform(result: UnifiedSearchResult, row: ImportRow): boolean {
  const released = result.availablePlatforms?.map((platform) => canonicalPlatform(platform).toLowerCase());
  if (!released?.length) return true;
  return row.copies.every(({ format }) => !format || released.includes(format.toLowerCase()));
}

/**
 * Picks the search result a row means. It's only certain when exactly one
 * result has the same title and fits the row's year and platform: a remake
 * shares its title with the original, and a spine doesn't say which it is.
 */
export function matchTitle(row: ImportRow, results: UnifiedSearchResult[]): TitleMatch | null {
  const wanted = comparableTitle(row.title);
  const sameTitle = results.filter(({ title }) => comparableTitle(title) === wanted);
  const fitting = sameTitle.filter((result) => {
    const year = releaseYear(result);
    // Regions release a year apart, and catalogs pick different ones.
    const fitsYear = row.year === null || (year !== null && Math.abs(year - row.year) <= 1);
    return fitsYear && isOnRowPlatform(result, row);
  });

  const result = fitting[0] ?? sameTitle[0] ?? results[0];
  return result ? { result, isCertain: fitting.length === 1 && !row.isUnsure } : null;
}

import { comparableTitle, squashedTitle } from "@/lib/comparable-title";
import { searchMedia } from "@/lib/external-apis";
import { matchTitle } from "@/lib/import/match-title";
import { readProductName } from "@/lib/product-name";
import type { ScannedGame, UnifiedSearchResult } from "@/types/media";

// Each retry asks both game catalogs again, and someone is waiting for the answer.
const MAX_RETRIES = 4;
const MIN_WORDS = 2;

interface ScannedGameMatches {
  results: UnifiedSearchResult[];
  game: ScannedGame;
}

/** Whether a result's title has every word searched for, so it isn't only a similar one. */
function hasCloseTitle(results: UnifiedSearchResult[], title: string): boolean {
  const words = comparableTitle(title).split(" ");
  return results.some((result) => words.every((word) => squashedTitle(result.title).includes(word)));
}

/** The title without its last word, then without its last two, and so on. */
function shorterTitles(title: string): string[] {
  const words = title.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
  const fewest = Math.max(MIN_WORDS, Math.ceil(words.length / 2));
  const count = Math.min(MAX_RETRIES, Math.max(0, words.length - fewest));
  return Array.from({ length: count }, (_, index) =>
    words
      .slice(0, words.length - index - 1)
      .join(" ")
      .replace(/[\s\-–:,+&/|([]+$/, ""),
  );
}

/** Puts exact matches for the shorter title first, then what the full name found, which can be the right game under another spelling. */
function mergeResults(title: string, shorter: UnifiedSearchResult[], full: UnifiedSearchResult[]): UnifiedSearchResult[] {
  const isExact = (result: UnifiedSearchResult) => squashedTitle(result.title) === squashedTitle(title);
  const ordered = [...shorter.filter(isExact), ...full, ...shorter];
  return [...new Map(ordered.map((result) => [`${result.source}:${result.externalId}`, result])).values()];
}

/** Shops add words after a title, such as a company's name, which can hide the game from a search. */
async function searchWithShorterTitles(title: string, platform: string | undefined, full: UnifiedSearchResult[]) {
  try {
    for (const shorterTitle of shorterTitles(title)) {
      const shorter = await searchMedia(shorterTitle, "GAME", platform);
      if (hasCloseTitle(shorter, shorterTitle)) {
        return { title: shorterTitle, results: mergeResults(shorterTitle, shorter, full) };
      }
    }
  } catch (error) {
    console.warn("Couldn't search for a scanned game by a shorter title", error);
  }
  return null;
}

/**
 * Finds a game from a shop's name for it. It's only certain when the whole name
 * fits one game: a shorter one can also be the title of an older game.
 */
export async function findScannedGame(productName: string, wantedPlatform?: string | null): Promise<ScannedGameMatches> {
  const { title, year, formats } = readProductName(productName, "GAME");
  const platform = wantedPlatform ?? formats[0];
  const results = await searchMedia(title, "GAME", platform);
  const shortened = hasCloseTitle(results, title) ? null : await searchWithShorterTitles(title, platform, results);
  if (shortened) {
    return { results: shortened.results, game: { title: shortened.title, platform: platform ?? null, isCertain: false } };
  }

  const copies = platform ? [{ format: platform, edition: null, seasons: [], completeSeries: false }] : [];
  const match = matchTitle({ line: 0, title, mediaType: "GAME", year, copies, isUnsure: false }, results);
  const isCertain = Boolean(match?.isCertain && match.result === results[0]);
  return { results, game: { title, platform: platform ?? null, isCertain } };
}

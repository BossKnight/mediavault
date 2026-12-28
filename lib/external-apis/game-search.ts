import { comparableTitle, squashedTitle, withoutYear } from "@/lib/comparable-title";
import { isBoxCover } from "@/lib/covers";
import { spelledOutEdition } from "@/lib/platform-editions";
import { canonicalPlatform, normalizePlatforms, withJapanesePlatforms } from "@/lib/platforms";
import type { UnifiedSearchResult } from "@/types/media";
import { isVersionId, separateVersions } from "./game-versions";
import { findBoxCoversByName, looseTitle, withoutStrayHd } from "./igdb";
import { isIgdbConfigured } from "./igdb-client";
import { type NamedGame, searchIgdb } from "./igdb-games";
import { searchRawg } from "./rawg";

/** RAWG's art shows a game's versions together, so each one's cover can only come from IGDB. */
async function withVersionCovers(games: UnifiedSearchResult[]): Promise<UnifiedSearchResult[]> {
  // A Japanese release's id looks like a version's, but its title would find the Western box.
  const versions = games.filter(
    ({ source, externalId, coverUrl }) => source === "RAWG" && isVersionId(externalId) && !isBoxCover(coverUrl),
  );
  if (versions.length === 0 || !isIgdbConfigured()) return games;
  try {
    const covers = await findBoxCoversByName(versions);
    const coverById = new Map(versions.map(({ externalId }, index) => [externalId, covers[index] ?? null]));
    return games.map((game) => ({ ...game, coverUrl: coverById.get(game.externalId) ?? game.coverUrl }));
  } catch (error) {
    console.warn("Couldn't find box covers for game versions", error);
    return games;
  }
}

const releaseYear = ({ releaseDate }: UnifiedSearchResult) => (releaseDate ? Number(releaseDate.slice(0, 4)) : null);

// RAWG dates many games by a later port, but this far apart it's usually another game: "Clue" is a
// 1992 SNES game in IGDB and a 1998 PC game in RAWG, which lists the SNES under it as well.
const MAX_YEARS_BETWEEN_PORTS = 5;

function sharesPlatform(a: UnifiedSearchResult, b: UnifiedSearchResult): boolean {
  const platforms = withJapanesePlatforms(a.availablePlatforms ?? []);
  const others = withJapanesePlatforms(b.availablePlatforms ?? []);
  return platforms.length === 0 || others.length === 0 || platforms.some((platform) => others.includes(platform));
}

function yearsApart(a: UnifiedSearchResult, b: UnifiedSearchResult): number {
  const [year, otherYear] = [releaseYear(a), releaseYear(b)];
  return year === null || otherYear === null ? Infinity : Math.abs(year - otherYear);
}

function areYearsTooFarApart(a: UnifiedSearchResult, b: UnifiedSearchResult): boolean {
  const years = yearsApart(a, b);
  return Number.isFinite(years) && years > MAX_YEARS_BETWEEN_PORTS;
}

const plainTitle = ({ title }: UnifiedSearchResult) => squashedTitle(withoutYear(title));
const isSameTitle = (a: UnifiedSearchResult, b: UnifiedSearchResult) => plainTitle(a) === plainTitle(b);

/**
 * IGDB's entry for a game RAWG found. Game shows have many games under one
 * title, so the year has to agree unless both catalogs have only one, and then
 * it can't be far off.
 */
function findCounterpart(game: UnifiedSearchResult, rawgGames: UnifiedSearchResult[], igdbGames: NamedGame[]) {
  const onSharedPlatform = igdbGames.filter(({ result }) => sharesPlatform(result, game));
  const sameTitle = onSharedPlatform.filter(({ result }) => isSameTitle(result, game));
  const isAlike = ({ result }: NamedGame) =>
    looseTitle(result.title) === looseTitle(game.title) && yearsApart(result, game) <= 1;
  const candidates = sameTitle.length > 0 ? sameTitle : onSharedPlatform.filter(isAlike);
  const [closest] = candidates.toSorted((a, b) => yearsApart(a.result, game) - yearsApart(b.result, game));
  if (!closest) return null;
  const isOnlyOne = candidates.length === 1 && rawgGames.filter((other) => isSameTitle(other, game)).length === 1;
  // Regions and platforms can be a year apart.
  if (isOnlyOne && !areYearsTooFarApart(closest.result, game)) return closest;
  return yearsApart(closest.result, game) <= 1 ? closest : null;
}

/** A game both catalogs have, under RAWG's id. */
function mergeCounterpart(game: UnifiedSearchResult, { result, names }: NamedGame): NamedGame {
  // Each catalog misses some of a game's ports, so a platform in either one counts.
  const availablePlatforms = normalizePlatforms([...(game.availablePlatforms ?? []), ...(result.availablePlatforms ?? [])]);
  // RAWG's art is promotional, so IGDB's box cover is the better one.
  const coverUrl = result.coverUrl ?? game.coverUrl;
  const title = withoutStrayHd(game.title, result.title, yearsApart(result, game));
  return { result: { ...game, title, availablePlatforms, coverUrl }, names: [game.title, ...names] };
}

/** RAWG's games with what IGDB adds to them, then the games only IGDB lists. */
function combine(rawgGames: UnifiedSearchResult[], igdbGames: NamedGame[]): NamedGame[] {
  const unmatched = new Set(igdbGames);
  const fromRawg = rawgGames.map((game): NamedGame => {
    const counterpart = findCounterpart(game, rawgGames, [...unmatched]);
    if (!counterpart) return { result: game, names: [game.title] };
    unmatched.delete(counterpart);
    return mergeCounterpart(game, counterpart);
  });
  return [...fromRawg, ...unmatched];
}

type Closeness = "same" | "contains" | "within" | "similar";
const CLOSENESS_ORDER: Closeness[] = ["same", "contains", "within", "similar"];

/** How closely one of a game's titles fits what was searched for. */
function closenessTo(query: string, names: string[]): Closeness {
  const words = comparableTitle(query).split(" ");
  const titles = names.map(squashedTitle);
  if (titles.includes(squashedTitle(query))) return "same";
  if (titles.some((title) => words.every((word) => title.includes(word)))) return "contains";
  // A shop's name for a game can have more words than its title.
  const isWithin = names.some((name) => comparableTitle(name).split(" ").every((word) => words.includes(word)));
  return isWithin ? "within" : "similar";
}

/** Puts exact titles first, oldest to newest so that a game show's many games are easy to go through. */
function rank(games: NamedGame[], query: string, platform: string | undefined): UnifiedSearchResult[] {
  const wantedPlatform = platform && canonicalPlatform(platform);
  const rated = games.map(({ result, names }) => ({
    result,
    closeness: closenessTo(query, names),
    isOnPlatform: Boolean(wantedPlatform && withJapanesePlatforms(result.availablePlatforms ?? []).includes(wantedPlatform)),
  }));
  const hasCloseTitle = rated.some(({ closeness }) => closeness === "same" || closeness === "contains");
  const looseFinds: Closeness[] = hasCloseTitle ? ["within", "similar"] : ["similar"];
  return rated
    // RAWG also finds misspelled titles. IGDB's looser finds are only noise beside those.
    .filter(({ result, closeness }) => result.source === "RAWG" || !looseFinds.includes(closeness))
    .toSorted(
      (a, b) =>
        CLOSENESS_ORDER.indexOf(a.closeness) - CLOSENESS_ORDER.indexOf(b.closeness) ||
        Number(b.isOnPlatform) - Number(a.isOnPlatform) ||
        // "9" sorts after any year, so games without a date go last.
        (a.closeness === "same" ? (a.result.releaseDate ?? "9").localeCompare(b.result.releaseDate ?? "9") : 0) ||
        // The longest title accounts for the most of what was searched for.
        (a.closeness === "within" ? b.result.title.length - a.result.title.length : 0),
    )
    .map(({ result }) => result);
}

/** RAWG alone still finds most games, so a search goes on without IGDB. */
async function searchIgdbIfPossible(query: string): Promise<NamedGame[]> {
  if (!isIgdbConfigured()) return [];
  try {
    return await searchIgdb(query);
  } catch (error) {
    console.warn("Couldn't search IGDB", error);
    return [];
  }
}

/**
 * Searches RAWG and IGDB together: RAWG has one listing per game, under its
 * Western title, and lacks some games altogether.
 */
export async function searchGames(query: string, platform?: string): Promise<UnifiedSearchResult[]> {
  const wanted = spelledOutEdition(query);
  const [rawgGames, igdbGames] = await Promise.all([searchRawg(wanted), searchIgdbIfPossible(wanted)]);
  const combined = combine(separateVersions(rawgGames, wanted), igdbGames);
  return withVersionCovers(rank(combined, wanted, platform));
}

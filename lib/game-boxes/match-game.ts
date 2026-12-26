import { comparableTitle, withoutYear } from "@/lib/comparable-title";
import type { CatalogGame } from "@/lib/game-boxes/box-catalog";

export interface WantedBox {
  // The game's title, and the user's own for it.
  titles: string[];
  year: number | null;
  // Where the box was sold, by LaunchBox's names, best first.
  regions: readonly string[];
}

const ROMAN_NUMERALS: Record<string, string> = {
  ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8", ix: "9", xi: "11", xii: "12", xiii: "13", xiv: "14", xv: "15", xvi: "16",
};
// What catalogs leave out of a title or add to it: "MediEvil I", "Hell's Kitchen: The (Video) Game".
const OPTIONAL_WORDS = new Set(["the", "a", "an", "and", "of", "for", "3d", "hd", "remaster", "remastered"]);
const OPTIONAL_ENDING = / (?:(?:the )?(?:video )?game|i)$/;
const EDITION = /\b(?:edition|directors cut)$/;

/** A title's words, with numbers and possessives written one way. */
function titleWords(title: string): string[] {
  // Greek letters stand in for Latin ones in "M∀RS".
  const words = comparableTitle(title.replaceAll("∀", "A"))
    .replace(OPTIONAL_ENDING, "")
    .split(" ")
    .filter((word) => !OPTIONAL_WORDS.has(word))
    .map((word) => ROMAN_NUMERALS[word] ?? word.replace(/^marvels$/, "marvel"));
  return words;
}

const exactKey = (title: string) => comparableTitle(title).replace(/\b(?:the|a|an|and|of)\b| /g, "");
// Catalogs tell versions apart in brackets: "Maniac Mansion (US Version)".
const looseKey = (title: string) => titleWords(title.replace(/\([^)]*\)/g, " ")).join("");

const bracketed = /\(([^)]*)\)/;
/** "Pocket Monsters (Pokemon Green Version)" goes by both names. */
function spellings(title: string): string[] {
  const plain = withoutYear(title).trim();
  const inBrackets = bracketed.exec(plain)?.[1];
  // The box says "New Edition", but catalogs often don't.
  if (/: new edition$/i.test(plain)) return [plain, plain.replace(/: new edition$/i, "")];
  return inBrackets ? [plain.replace(bracketed, "").trim(), inBrackets, plain] : [plain];
}

const yearsAgree = (game: CatalogGame, year: number | null) =>
  year !== null && game.year !== null && Math.abs(game.year - year) <= 1;

const startsWithWords = (words: string[], start: string[]) => start.every((word, index) => words[index] === word);

/** Whether `name` is this title with more around it: another part before or after a colon, or an edition. */
function isLongerName(name: string, title: string, sameYear: boolean): boolean {
  const nameParts = name.split(":").map(titleWords);
  const titleParts = title.split(":").map(titleWords);
  const key = (words: string[]) => words.join("");
  if (titleParts.length > 1) {
    // "E.T.: Interplanetary Mission" is "E.T. The Extra-Terrestrial: Interplanetary Mission".
    const hasSameParts =
      nameParts.length === titleParts.length &&
      titleParts.every((part, index) => index === 0 || key(part) === key(nameParts[index]!));
    return sameYear && hasSameParts && startsWithWords(nameParts[0]!, titleParts[0]!);
  }
  const isPart = nameParts.length > 1 && nameParts.some((part) => key(part) === key(titleParts[0]!));
  return isPart && (sameYear || EDITION.test(comparableTitle(name)));
}

/** Prefers one with a box from the right place, then with any box, then from the right year. */
function pickBest(games: CatalogGame[], wanted: WantedBox): CatalogGame | null {
  const score = ({ fronts, ...game }: CatalogGame) =>
    (fronts.some(({ region }) => wanted.regions.includes(region)) ? 4 : 0) +
    (fronts.length > 0 ? 2 : 0) +
    (yearsAgree({ fronts, ...game }, wanted.year) ? 1 : 0);
  return games.toSorted((a, b) => score(b) - score(a))[0] ?? null;
}

export interface GameIndex {
  games: CatalogGame[];
  // Each by the spelling of its own name, then of its other names.
  lookups: { keyOf: (title: string) => string; byKey: Map<string, CatalogGame[]> }[];
}

function indexBy(games: CatalogGame[], keyOf: (title: string) => string, namesOf: (game: CatalogGame) => string[]) {
  const byKey = new Map<string, CatalogGame[]>();
  for (const game of games) {
    for (const key of new Set(namesOf(game).map(keyOf))) {
      const sameKey = byKey.get(key);
      if (sameKey) sameKey.push(game);
      else byKey.set(key, [game]);
    }
  }
  return { keyOf, byKey };
}

/** Prepares one platform's games for looking titles up, from the closest spelling to the loosest. */
export function indexGames(games: CatalogGame[]): GameIndex {
  const mainName = ({ name }: CatalogGame) => [name];
  const otherNames = ({ otherNames: names }: CatalogGame) => names;
  const lookups = [exactKey, looseKey].flatMap((keyOf) => [
    indexBy(games, keyOf, mainName),
    indexBy(games, keyOf, otherNames),
  ]);
  return { games, lookups };
}

/**
 * The catalog's entry for a game, out of those on its platform, or null when
 * it isn't listed or it isn't clear which one it is.
 */
export function matchGame({ games, lookups }: GameIndex, wanted: WantedBox): CatalogGame | null {
  const titles = wanted.titles.flatMap(spellings);
  for (const { keyOf, byKey } of lookups) {
    const keys = titles.map(keyOf).filter(Boolean);
    const match = pickBest(keys.flatMap((key) => byKey.get(key) ?? []), wanted);
    if (match) return match;
  }

  const longer = games.filter((game) =>
    [game.name, ...game.otherNames].some((name) =>
      titles.some((title) => isLongerName(name, title, yearsAgree(game, wanted.year))),
    ),
  );
  return longer.length === 1 ? longer[0]! : null;
}

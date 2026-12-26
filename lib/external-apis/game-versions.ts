import { comparableTitle } from "@/lib/comparable-title";
import type { UnifiedSearchResult } from "@/types/media";

interface GameVersion {
  id: string;
  title: string;
  // The word that tells it apart from the others released with it.
  word: string;
}

const version = (title: string, word: string): GameVersion => ({
  id: comparableTitle(word).replaceAll(" ", "-"),
  title: `Pokémon${title.startsWith("Let's") ? ":" : ""} ${title}`,
  word,
});

const handheldVersions = (...words: string[]) => words.map((word) => version(`${word} Version`, word));

// RAWG lists versions sold separately as one game. These are its titles for
// them, with what each box says.
const SHARED_LISTINGS: [rawgTitle: string, versions: GameVersion[]][] = [
  [
    "Pokémon Red, Blue, Yellow",
    [...handheldVersions("Red", "Blue"), version("Yellow Version: Special Pikachu Edition", "Yellow")],
  ],
  ["Pokémon Gold, Silver", handheldVersions("Gold", "Silver")],
  ["Pokémon Ruby, Sapphire, Emerald", handheldVersions("Ruby", "Sapphire", "Emerald")],
  ["Pokémon FireRed, LeafGreen", handheldVersions("FireRed", "LeafGreen")],
  ["Pokémon Diamond, Pearl", handheldVersions("Diamond", "Pearl")],
  ["Pokémon HeartGold, SoulSilver", handheldVersions("HeartGold", "SoulSilver")],
  ["Pokémon Black, White", handheldVersions("Black", "White")],
  ["Pokémon Black 2, White 2", [version("Black Version 2", "Black"), version("White Version 2", "White")]],
  ["Pokémon X, Y", [version("X", "X"), version("Y", "Y")]],
  ["Pokémon Alpha Sapphire, Omega Ruby", [version("Omega Ruby", "Ruby"), version("Alpha Sapphire", "Sapphire")]],
  ["Pokémon Sun, Moon", [version("Sun", "Sun"), version("Moon", "Moon")]],
  ["Pokémon Ultra Sun, Ultra Moon", [version("Ultra Sun", "Sun"), version("Ultra Moon", "Moon")]],
  [
    "Pokémon: Let's Go, Pikachu! and Eevee!",
    [version("Let's Go, Pikachu!", "Pikachu"), version("Let's Go, Eevee!", "Eevee")],
  ],
  ["Pokémon Sword and Shield", [version("Sword", "Sword"), version("Shield", "Shield")]],
  [
    "Pokémon Brilliant Diamond, Shining Pearl",
    [version("Brilliant Diamond", "Diamond"), version("Shining Pearl", "Pearl")],
  ],
  ["Pokémon Scarlet and Violet", [version("Scarlet", "Scarlet"), version("Violet", "Violet")]],
];

const versionsByTitle = new Map(SHARED_LISTINGS.map(([title, versions]) => [comparableTitle(title), versions]));

const mentions = (text: string, { word }: GameVersion) => new RegExp(`\\b${word}\\b`).test(text);

/** A description without the sentences that fail a check. Many of RAWG's break lines in the middle of a sentence. */
export function withoutSentences(overview: string | null, isUnwanted: (sentence: string) => boolean): string | null {
  const paragraphs = (overview ?? "").split(/\r?\n\s*\n/).map((paragraph) =>
    paragraph
      .split(/(?<=[.!?])\s+(?=[\p{Lu}"“])/u)
      .filter((sentence) => !isUnwanted(sentence))
      .join(" "),
  );
  return paragraphs.filter(Boolean).join("\n\n") || null;
}

/** Each version RAWG lists under this game, or none when it's a single game. */
export function versionsOf(game: UnifiedSearchResult): UnifiedSearchResult[] {
  const versions = versionsByTitle.get(comparableTitle(game.title)) ?? [];
  return versions.map((current) => ({
    ...game,
    externalId: `${game.externalId}:${current.id}`,
    title: current.title,
    // RAWG's art shows every version.
    coverUrl: null,
    overview: withoutSentences(game.overview, (sentence) =>
      versions.some((other) => other !== current && mentions(sentence, other)),
    ),
  }));
}

/** The RAWG id in a game's id, which names a version too when RAWG lists several as one game. */
export const rawgIdOf = (externalId: string) => externalId.split(":")[0] ?? externalId;

export const isVersionId = (externalId: string) => externalId.includes(":");

/** Search results with each version as its own game, starting with the one the search names. */
export function separateVersions(games: UnifiedSearchResult[], query: string): UnifiedSearchResult[] {
  const searched = new Set(comparableTitle(query).split(" "));
  const isNamed = ({ externalId }: UnifiedSearchResult) => searched.has(externalId.split(":")[1] ?? "");

  const separated = games.flatMap((game) => {
    const versions = versionsOf(game);
    return versions.length > 0 ? versions.toSorted((a, b) => Number(isNamed(b)) - Number(isNamed(a))) : [game];
  });

  // RAWG also has stray listings for a few single versions.
  const versionTitles = new Set(
    separated.filter(({ externalId }) => isVersionId(externalId)).map(({ title }) => comparableTitle(title)),
  );
  return separated.filter(
    ({ externalId, title }) => isVersionId(externalId) || !versionTitles.has(comparableTitle(title)),
  );
}

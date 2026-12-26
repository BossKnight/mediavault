import { squashedTitle } from "@/lib/comparable-title";
import { canonicalPlatform, normalizePlatforms } from "@/lib/platforms";
import type { UnifiedSearchResult } from "@/types/media";
import { withoutSentences } from "./game-versions";
import { igdbCoverUrl } from "./igdb";
import { AGE_RATING_FIELDS, findEsrbRating, type IgdbAgeRating } from "./igdb-age-ratings";
import { askIgdb, quotable } from "./igdb-client";
import { COMPANY_FIELDS, findCompany, type InvolvedCompany } from "./igdb-companies";
import { toGameGenres } from "./igdb-genres";
import { type IgdbSeriesRecord, readGameSeries, SERIES_FIELDS, toIsoDate } from "./igdb-series";

interface IgdbRelease {
  // Seconds since 1970. Missing when only the platform is known.
  date?: number;
  platform?: { name: string };
  release_region?: number;
}

export interface IgdbGameRecord extends IgdbSeriesRecord {
  id: number;
  name: string;
  summary?: string;
  cover?: { image_id: string };
  genres?: { name: string }[];
  platforms?: { name: string }[];
  release_dates?: IgdbRelease[];
  alternative_names?: { name: string; comment?: string }[];
  game_localizations?: { name?: string; region?: number; cover?: { image_id: string } }[];
  involved_companies?: InvolvedCompany[];
  age_ratings?: IgdbAgeRating[];
}

/** A search result with every title it goes by, which decides whether it fits a search. */
export interface NamedGame {
  result: UnifiedSearchResult;
  names: string[];
}

const FIELDS = [
  "name",
  "first_release_date",
  "game_type",
  "summary",
  "cover.image_id",
  "genres.name",
  "platforms.name",
  "release_dates.date",
  "release_dates.platform.name",
  "release_dates.release_region",
  "alternative_names.name",
  "alternative_names.comment",
  "game_localizations.name",
  "game_localizations.region",
  "game_localizations.cover.image_id",
  ...COMPANY_FIELDS,
  ...AGE_RATING_FIELDS,
];

// Long-running game shows have over 60 games under one name.
const MAX_BY_NAME = 100;
const MAX_BY_OTHER_NAME = 50;

// Add-ons, mods, episodes, seasons, forks, packs and updates, which aren't sold as games of their own.
const NOT_A_GAME = [1, 5, 6, 7, 12, 13, 14];
const NEVER_ON_A_SHELF = ["Android", "iOS", "Legacy Mobile Device", "Web browser", "Windows Phone", "BlackBerry OS"];

// IGDB numbers its regions differently for titles and for release dates.
const JAPAN_TITLE_REGION = 3;
const JAPAN_RELEASE_REGION = 5;
const JAPANESE_CONSOLES: Record<string, string> = { NES: "Famicom", SNES: "Super Famicom" };

const IGDB_PLATFORM_NAMES: Record<string, string> = {
  "PC (Microsoft Windows)": "PC",
  "Nintendo Entertainment System": "NES",
  "Super Nintendo Entertainment System": "SNES",
  "Family Computer Disk System": "Famicom Disk System",
  "New Nintendo 3DS": "3DS",
  "PlayStation Portable": "PSP",
  "Sega Mega Drive/Genesis": "Genesis",
};

const platformName = ({ name }: { name: string }) => canonicalPlatform(IGDB_PLATFORM_NAMES[name] ?? name);

function toResult(game: IgdbGameRecord): UnifiedSearchResult {
  return {
    source: "IGDB",
    externalId: String(game.id),
    mediaType: "GAME",
    title: game.name,
    releaseDate: toIsoDate(game.first_release_date),
    coverUrl: game.cover ? igdbCoverUrl(game.cover.image_id) : null,
    overview: game.summary?.trim() || null,
    genres: toGameGenres((game.genres ?? []).map(({ name }) => name)),
    creator: findCompany(game.involved_companies, "developer"),
    publisher: findCompany(game.involved_companies, "publisher"),
    esrbRating: findEsrbRating(game.age_ratings),
    availablePlatforms: normalizePlatforms((game.platforms ?? []).map(platformName)),
  };
}

const isJapaneseComment = (comment = "") => /\bjapan/i.test(comment) && !/acronym|abbreviat|translat/i.test(comment);

const JAPANESE_SCRIPT = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;

/**
 * The title to list a Japanese release under. Many boxes carry a name in Latin
 * letters before the Japanese one ("Mother 2 ギーグの逆襲"), which is what
 * people outside Japan call it.
 */
function readableTitle(names: string[]): string | undefined {
  const [boxTitle] = names;
  if (!boxTitle || !JAPANESE_SCRIPT.test(boxTitle)) return boxTitle;
  const latinPart = boxTitle.slice(0, boxTitle.search(JAPANESE_SCRIPT));
  // "Dr. マリオ" starts with only a word of the name.
  const isWholeName = /\s$/.test(latinPart) && (latinPart.match(/\p{L}/gu) ?? []).length >= 4;
  return isWholeName ? latinPart.trim() : (names.find((name) => !JAPANESE_SCRIPT.test(name)) ?? boxTitle);
}

function japaneseReleases({ release_dates = [], platforms = [] }: IgdbGameRecord) {
  const releases = release_dates.filter(({ release_region }) => release_region === JAPAN_RELEASE_REGION);
  const dates = releases.flatMap(({ date }) => date ?? []);
  const releasedOn = releases.flatMap(({ platform }) => platform ?? []);
  // Some games name their Japanese title but not when or on what it came out.
  const consoles = (releasedOn.length > 0 ? releasedOn : platforms).map(platformName);
  return {
    releaseDate: toIsoDate(dates.length > 0 ? Math.min(...dates) : undefined),
    availablePlatforms: normalizePlatforms(consoles.map((name) => JAPANESE_CONSOLES[name] ?? name)),
  };
}

/** The game as sold in Japan, when it has another title there, with its own box and nothing from the Western one. */
function japaneseRelease(game: IgdbGameRecord): NamedGame | null {
  const localization = game.game_localizations?.find(({ region }) => region === JAPAN_TITLE_REGION);
  const names = [
    ...(localization?.name ? [localization.name] : []),
    ...(game.alternative_names ?? []).filter(({ comment }) => isJapaneseComment(comment)).map(({ name }) => name),
  ];
  const title = readableTitle(names);
  if (!title || names.some((name) => squashedTitle(name) === squashedTitle(game.name))) return null;

  const result = toResult(game);
  const westernTitle = game.name.toLowerCase();
  return {
    names: [title, ...names],
    result: {
      ...result,
      ...japaneseReleases(game),
      externalId: `${game.id}:japan`,
      title,
      coverUrl: localization?.cover ? igdbCoverUrl(localization.cover.image_id) : null,
      overview: withoutSentences(result.overview, (sentence) => sentence.toLowerCase().includes(westernTitle)),
      // The ESRB only rates games sold in North America.
      esrbRating: null,
      isJapaneseRelease: true,
    },
  };
}

function toNamedGames(game: IgdbGameRecord): NamedGame[] {
  const otherNames = (game.alternative_names ?? []).filter(({ comment }) => !isJapaneseComment(comment));
  const japanese = japaneseRelease(game);
  const names = [game.name, ...otherNames.map(({ name }) => name)];
  return [{ result: toResult(game), names }, ...(japanese ? [japanese] : [])];
}

function isOnAShelf({ game_type = 0, platforms = [] }: IgdbGameRecord): boolean {
  const isDigitalOnly = platforms.length > 0 && platforms.every(({ name }) => NEVER_ON_A_SHELF.includes(name));
  return !NOT_A_GAME.includes(game_type) && !isDigitalOnly;
}

/** IGDB's search covers its main titles, and mostly not the others. */
const gamesByName = (query: string) =>
  askIgdb<IgdbGameRecord>("games", `search "${query}"; fields ${FIELDS.join(",")}; limit ${MAX_BY_NAME};`);

/** Games with another title, such as their Japanese one, that starts like this. */
async function gamesByOtherName(query: string): Promise<IgdbGameRecord[]> {
  // "MOTHER2" and "Mother 2" are both in use.
  const spellings = new Set([
    query,
    query.replace(/(\p{L})(\d)/gu, "$1 $2"),
    query.replace(/(\p{L}) (\d)/gu, "$1$2"),
  ]);
  const condition = [...spellings].map((spelling) => `name ~ "${spelling}"*`).join(" | ");
  const fields = FIELDS.map((field) => `game.${field}`).join(",");
  const queries = ["game_localizations", "alternative_names"].map(
    (endpoint) => `query ${endpoint} "${endpoint}" { fields ${fields}; where ${condition}; limit ${MAX_BY_OTHER_NAME}; };`,
  );
  const answers = await askIgdb<{ result?: { game?: IgdbGameRecord }[] }>("multiquery", queries.join("\n"));
  return answers.flatMap(({ result = [] }) => result.flatMap(({ game }) => game ?? []));
}

/**
 * Searches IGDB for games by any of their titles. A game sold under another
 * title in Japan comes back as two.
 */
export async function searchIgdb(query: string): Promise<NamedGame[]> {
  const term = quotable(query.normalize("NFKC").replace(/[^\p{L}\p{M}\p{N}'&]+/gu, " "));
  if (!term) return [];

  const [byName, byOtherName] = await Promise.allSettled([gamesByName(term), gamesByOtherName(term)]);
  if (byName.status === "rejected") throw byName.reason;
  if (byOtherName.status === "rejected") console.warn("Couldn't search IGDB by other titles", byOtherName.reason);

  const found = [...byName.value, ...(byOtherName.status === "fulfilled" ? byOtherName.value : [])];
  const games = new Map(found.filter(isOnAShelf).map((game) => [game.id, game]));
  return [...games.values()].flatMap(toNamedGames);
}

const IGDB_ID = /^(\d+)(?::japan)?$/;

/** One game by the id a search result gave it. Null when IGDB no longer has it. */
export async function getIgdbDetails(externalId: string): Promise<UnifiedSearchResult | null> {
  const id = externalId.match(IGDB_ID)?.[1];
  if (!id) return null;
  const [game] = await askIgdb<IgdbGameRecord>("games", `fields ${[...FIELDS, ...SERIES_FIELDS].join(",")}; where id = ${id};`);
  const release = game && toNamedGames(game).find(({ result }) => result.externalId === externalId)?.result;
  if (!release) return null;
  const { seriesName, originalReleaseDate } = readGameSeries(game, game.name);
  // A Japanese release came out on its own date, often before the Western one.
  return { ...release, seriesName, originalReleaseDate: release.isJapaneseRelease ? release.releaseDate : originalReleaseDate };
}

import type { FillableDetails } from "@/lib/blank-details";
import { comparableTitle, withoutYear } from "@/lib/comparable-title";
import { AGE_RATING_FIELDS, findEsrbRating, type IgdbAgeRating } from "./igdb-age-ratings";
import { askIgdb, quotable } from "./igdb-client";
import { COMPANY_FIELDS, findCompany, type InvolvedCompany } from "./igdb-companies";
import { toGameGenres } from "./igdb-genres";
import { type GameSeries, type IgdbSeriesRecord, readGameSeries, SERIES_FIELDS, toIsoDate } from "./igdb-series";

// The largest upright size, about 810 pixels wide. lib/covers.ts asks for smaller ones.
const COVER_BASE_URL = "https://images.igdb.com/igdb/image/upload/t_1080p";

export const igdbCoverUrl = (imageId: string) => `${COVER_BASE_URL}/${imageId}.jpg`;

interface IgdbGame extends IgdbSeriesRecord {
  name: string;
  alternative_names?: { name: string }[];
  cover: { image_id: string };
  summary?: string;
  genres?: { name: string }[];
  involved_companies?: InvolvedCompany[];
  age_ratings?: IgdbAgeRating[];
}

const FIELDS = [
  "name",
  "alternative_names.name",
  "cover.image_id",
  "summary",
  "genres.name",
  ...COMPANY_FIELDS,
  ...AGE_RATING_FIELDS,
  ...SERIES_FIELDS,
];

const findGames = (selection: string) =>
  askIgdb<IgdbGame>(
    "games",
    `${selection} fields ${FIELDS.join(",")}; limit 50;`,
  );

const searchGames = (title: string) => findGames(`search "${quotable(title)}"; where cover != null;`);

/** Its search can miss a game that it lists, so this asks for every name with the same beginning. */
const gamesStartingWith = (title: string) => findGames(`where cover != null & name ~ "${quotable(title)}"*;`);

const releaseYear = ({ first_release_date }: IgdbGame) =>
  first_release_date === undefined ? null : new Date(first_release_date * 1000).getUTCFullYear();


/**
 * The game with this title. Remakes and reboots share a title, so with several
 * to choose from, the release year has to agree.
 */
function pickGame(games: IgdbGame[], title: string, year: number | null): IgdbGame | null {
  const wanted = comparableTitle(title);
  const isWanted = (name: string) => comparableTitle(name) === wanted;
  const sameName = games.filter(({ name }) => isWanted(name));
  const sameTitle =
    sameName.length > 0 ? sameName : games.filter((game) => game.alternative_names?.some(({ name }) => isWanted(name)));
  if (sameTitle.length <= 1) return sameTitle[0] ?? null;
  if (year === null) return null;

  const yearsApart = (game: IgdbGame) => Math.abs((releaseYear(game) ?? Infinity) - year);
  const [closest] = sameTitle.toSorted((a, b) => yearsApart(a) - yearsApart(b));
  // Regions and platforms can be a year apart.
  return closest && yearsApart(closest) <= 1 ? closest : null;
}

const EDITION_ENDING = /(?:: the game| for nintendo switch| hd| remaster(?:ed)?)$/i;

/** What's left when catalogs differ over an edition's name, a "for" or a space: "Smash Bros. (for) Wii U". */
export const looseTitle = (title: string) =>
  comparableTitle(title.replace(EDITION_ENDING, "")).replace(/ for /g, " ").replaceAll(" ", "");

/**
 * RAWG adds "HD" to some titles that don't have it on the box, such as "You Don't Know Jack HD".
 * A real HD remaster comes out years after the game it's named after.
 */
export function withoutStrayHd(title: string, igdbTitle: string, yearsApart: number): string {
  const plain = title.replace(/ hd$/i, "");
  const isStray = plain !== title && yearsApart <= 1 && comparableTitle(plain) === comparableTitle(igdbTitle);
  return isStray ? plain : title;
}

/** Without the exact title, a release year that disagrees rules a game out. An unknown one only passes alone. */
function pickSimilarGame(games: IgdbGame[], title: string, year: number | null): IgdbGame | null {
  if (year === null) return null;
  const similar = games.filter(({ name }) => looseTitle(name) === looseTitle(title));
  const sameYear = similar.filter((game) => Math.abs((releaseYear(game) ?? Infinity) - year) <= 1);
  const candidates = sameYear.length > 0 ? sameYear : similar;
  const [only] = candidates;
  if (!only || candidates.length > 1) return null;
  return sameYear.length > 0 || releaseYear(only) === null ? only : null;
}

interface WantedGame {
  title: string;
  releaseDate: string | null;
}

const wantedYear = ({ releaseDate }: WantedGame) => (releaseDate ? Number(releaseDate.slice(0, 4)) : null);

const coverUrlOf = ({ cover }: IgdbGame) => igdbCoverUrl(cover.image_id);

/** IGDB's game with a cover for this one, or null when it has none or it isn't clear which game is meant. */
async function findGame(game: WantedGame): Promise<IgdbGame | null> {
  const title = withoutYear(game.title);
  const year = wantedYear(game);
  const pick = (games: IgdbGame[]) => pickGame(games, title, year) ?? pickSimilarGame(games, title, year);

  // Titles that run two words together, such as "PocketBike", are listed apart.
  const beginning = title.replace(EDITION_ENDING, "").replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2");
  return pick(await searchGames(title)) ?? pick(await gamesStartingWith(beginning));
}

export interface BoxDetails extends GameSeries {
  title: string;
  coverUrl: string;
  creator: string | null;
  publisher: string | null;
  esrbRating: string | null;
}

/** A game's box cover, series, makers and ESRB rating, or null when IGDB doesn't have the game or it isn't clear which one it is. */
export async function findBoxDetails(game: WantedGame): Promise<BoxDetails | null> {
  const match = await findGame(game);
  if (!match) return null;
  const year = wantedYear(game);
  const yearsApart = Math.abs((releaseYear(match) ?? Infinity) - (year ?? Infinity));
  return {
    title: withoutStrayHd(game.title, match.name, yearsApart),
    coverUrl: coverUrlOf(match),
    creator: findCompany(match.involved_companies, "developer"),
    publisher: findCompany(match.involved_companies, "publisher"),
    esrbRating: findEsrbRating(match.age_ratings),
    ...readGameSeries(match, game.title, year),
  };
}

/** What IGDB can add to a game that RAWG describes only in part. */
export async function findGameDetails(game: WantedGame): Promise<FillableDetails | null> {
  const match = await findGame(game);
  return (
    match && {
      coverUrl: coverUrlOf(match),
      overview: match.summary ?? null,
      genres: toGameGenres((match.genres ?? []).map(({ name }) => name)),
      releaseDate: toIsoDate(match.first_release_date),
      // lib/game-updates.ts looks up the developer, along with the publisher.
      creator: null,
    }
  );
}

/** Box covers for games titled as IGDB titles them, in one request. */
export async function findBoxCoversByName(games: WantedGame[]): Promise<(string | null)[]> {
  const names = games.map(({ title }) => `name ~ "${quotable(title)}"`).join(" | ");
  const found = await findGames(`where cover != null & (${names});`);
  return games.map(({ title, releaseDate }) => {
    const match = pickGame(found, title, wantedYear({ title, releaseDate }));
    return match && coverUrlOf(match);
  });
}

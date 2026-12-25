import type { FillableDetails } from "@/lib/blank-details";
import { comparableTitle } from "@/lib/comparable-title";
import { toGameGenres } from "./igdb-genres";

const TOKEN_URL = "https://id.twitch.tv/oauth2/token";
const GAMES_URL = "https://api.igdb.com/v4/games";
// The largest upright size, about 810 pixels wide. lib/covers.ts asks for smaller ones.
const COVER_BASE_URL = "https://images.igdb.com/igdb/image/upload/t_1080p";
const REQUEST_TIMEOUT_MS = 5000;
const RETRY_DELAY_MS = 1000;
const RENEW_EARLY_MS = 60 * 60 * 1000;

interface IgdbGame {
  name: string;
  // Seconds since 1970.
  first_release_date?: number;
  alternative_names?: { name: string }[];
  cover: { image_id: string };
  summary?: string;
  genres?: { name: string }[];
}

class IgdbError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "IgdbError";
  }
}

/** IGDB is optional: without its keys, games keep RAWG's art. */
export function isIgdbConfigured(): boolean {
  return Boolean(process.env.IGDB_CLIENT_ID && process.env.IGDB_CLIENT_SECRET);
}

let savedToken: { value: string; expiresAt: number } | null = null;

/** Twitch limits how many tokens an app can have, so one is kept until shortly before it expires. */
async function getToken(): Promise<string> {
  if (savedToken && savedToken.expiresAt > Date.now()) return savedToken.value;

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({
      client_id: process.env.IGDB_CLIENT_ID ?? "",
      client_secret: process.env.IGDB_CLIENT_SECRET ?? "",
      grant_type: "client_credentials",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new IgdbError(`Twitch refused the IGDB keys with status ${response.status}`, response.status);

  const { access_token, expires_in } = (await response.json()) as { access_token: string; expires_in: number };
  savedToken = { value: access_token, expiresAt: Date.now() + expires_in * 1000 - RENEW_EARLY_MS };
  return access_token;
}

async function requestGames(query: string): Promise<Response> {
  return fetch(GAMES_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Client-ID": process.env.IGDB_CLIENT_ID ?? "",
      Authorization: `Bearer ${await getToken()}`,
    },
    body: query,
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
}

async function findGames(selection: string): Promise<IgdbGame[]> {
  const query = `${selection} fields name,first_release_date,alternative_names.name,cover.image_id,summary,genres.name; limit 50;`;

  let response = await requestGames(query);
  if (response.status === 429) {
    // It allows 4 requests a second, which adding several games at once can pass.
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    response = await requestGames(query);
  }
  if (response.status === 401) savedToken = null;
  if (!response.ok) throw new IgdbError(`IGDB search failed with status ${response.status}`, response.status);
  return (await response.json()) as IgdbGame[];
}

/** IGDB's queries put a title in quotes. */
const quotable = (title: string) => title.replace(/["\\]/g, " ").trim();

const searchGames = (title: string) => findGames(`search "${quotable(title)}"; where cover != null;`);

/** Its search can miss a game that it lists, so this asks for every name with the same beginning. */
const gamesStartingWith = (title: string) => findGames(`where cover != null & name ~ "${quotable(title)}"*;`);

const releaseYear = ({ first_release_date }: IgdbGame) =>
  first_release_date === undefined ? null : new Date(first_release_date * 1000).getUTCFullYear();

/** RAWG adds the year to some titles that others share, such as "DOOM (2016)". */
const withoutYear = (title: string) => title.replace(/\s*\((?:19|20)\d{2}\)$/, "");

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
const looseTitle = (title: string) =>
  comparableTitle(title.replace(EDITION_ENDING, "")).replace(/ for /g, " ").replaceAll(" ", "");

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

const coverUrlOf = ({ cover }: IgdbGame) => `${COVER_BASE_URL}/${cover.image_id}.jpg`;

/** IGDB's game with a cover for this one, or null when it has none or it isn't clear which game is meant. */
async function findGame(game: WantedGame): Promise<IgdbGame | null> {
  const title = withoutYear(game.title);
  const year = game.releaseDate ? Number(game.releaseDate.slice(0, 4)) : null;
  const pick = (games: IgdbGame[]) => pickGame(games, title, year) ?? pickSimilarGame(games, title, year);

  // Titles that run two words together, such as "PocketBike", are listed apart.
  const beginning = title.replace(EDITION_ENDING, "").replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2");
  return pick(await searchGames(title)) ?? pick(await gamesStartingWith(beginning));
}

export async function findBoxCover(game: WantedGame): Promise<string | null> {
  const match = await findGame(game);
  return match && coverUrlOf(match);
}

/** What IGDB can add to a game that RAWG describes only in part. */
export async function findGameDetails(game: WantedGame): Promise<FillableDetails | null> {
  const match = await findGame(game);
  return (
    match && {
      coverUrl: coverUrlOf(match),
      overview: match.summary ?? null,
      genres: toGameGenres((match.genres ?? []).map(({ name }) => name)),
      releaseDate: null,
      creator: null,
    }
  );
}

/** Box covers for games titled as IGDB titles them, in one request. */
export async function findBoxCoversByName(games: WantedGame[]): Promise<(string | null)[]> {
  const names = games.map(({ title }) => `name ~ "${quotable(title)}"`).join(" | ");
  const found = await findGames(`where cover != null & (${names});`);
  return games.map(({ title, releaseDate }) => {
    const match = pickGame(found, title, releaseDate ? Number(releaseDate.slice(0, 4)) : null);
    return match && coverUrlOf(match);
  });
}

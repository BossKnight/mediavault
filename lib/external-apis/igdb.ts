import { comparableTitle } from "@/lib/comparable-title";
import type { UnifiedSearchResult } from "@/types/media";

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

const GAME_FIELDS = "fields name,first_release_date,alternative_names.name,cover.image_id;";

const withoutQuotes = (title: string) => title.replace(/["\\]/g, " ");

async function queryGames(query: string): Promise<IgdbGame[]> {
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

const searchGames = (title: string) =>
  queryGames(`search "${withoutQuotes(title)}"; ${GAME_FIELDS} where cover != null; limit 50;`);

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

type CoverSubject = Pick<UnifiedSearchResult, "title" | "releaseDate">;

function pickCover(games: IgdbGame[], { title, releaseDate }: CoverSubject): string | null {
  const match = pickGame(games, withoutYear(title), releaseDate ? Number(releaseDate.slice(0, 4)) : null);
  return match && `${COVER_BASE_URL}/${match.cover.image_id}.jpg`;
}

/** The address of a game's box cover, or null when IGDB has none or it isn't clear which game is meant. */
export async function findBoxCover(game: CoverSubject): Promise<string | null> {
  return pickCover(await searchGames(withoutYear(game.title)), game);
}

/** Box covers for games titled as IGDB titles them, in one request. */
export async function findBoxCoversByName(games: CoverSubject[]): Promise<(string | null)[]> {
  const names = games.map(({ title }) => `name = "${withoutQuotes(title)}"`).join(" | ");
  const found = await queryGames(`${GAME_FIELDS} where cover != null & (${names}); limit 100;`);
  return games.map((game) => pickCover(found, game));
}

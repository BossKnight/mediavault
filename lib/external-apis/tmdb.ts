import { comparableTitle } from "@/lib/comparable-title";
import type { UnifiedSearchResult } from "@/types/media";
import { normalizeTmdbDetails, normalizeTmdbResult } from "./normalize";
import { requestTimeout } from "./request-timeout";
import type {
  TmdbDetails,
  TmdbEpisodeOrder,
  TmdbFindResponse,
  TmdbSearchResponse,
  TmdbSeason,
  TmdbShowSeasons,
} from "./types";

// Season 1 says how long an episode runs when the show itself doesn't.
const APPENDED = { MOVIE: "external_ids,release_dates", TV: "external_ids,content_ratings,season/1" };
// The most TMDB adds to one response.
const MAX_APPENDED = 20;
const TMDB_BASE_URL = "https://api.themoviedb.org/3";

class TmdbApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "TmdbApiError";
  }
}

async function fetchTmdbSearch(
  query: string,
  mediaType: "MOVIE" | "TV",
  includeAdult: boolean,
): Promise<UnifiedSearchResult[]> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    throw new Error("TMDB_API_KEY is not configured");
  }

  const endpoint = mediaType === "MOVIE" ? "search/movie" : "search/tv";
  const url = new URL(`${TMDB_BASE_URL}/${endpoint}`);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("query", query);
  url.searchParams.set("include_adult", String(includeAdult));

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: requestTimeout(),
    // Results for a given query rarely change within an hour, and repeat
    // searches (retyping, other users) are common. TMDB's terms allow
    // caching for up to six months. Next only caches 200 responses.
    next: { revalidate: 60 * 60 },
  });

  if (!response.ok) {
    throw new TmdbApiError(
      `TMDB search failed with status ${response.status}`,
      response.status,
    );
  }

  const data = (await response.json()) as TmdbSearchResponse;
  return data.results.map((result) => normalizeTmdbResult(result, mediaType));
}

/**
 * Searches TMDB for movies or TV shows and returns normalized results.
 * Requires TMDB_API_KEY to be set (a v3 API key, not a read access token).
 *
 * Adult titles stay out of the way of ordinary searches: they're only looked
 * for when nothing ordinary has the searched title, and then only one with
 * that exact title joins ordinary results. It goes first, because a barcode
 * scan picks the first result.
 */
export async function searchTmdb(
  query: string,
  mediaType: "MOVIE" | "TV",
): Promise<UnifiedSearchResult[]> {
  const ordinary = await fetchTmdbSearch(query, mediaType, false);
  const wanted = comparableTitle(query);
  const hasWantedTitle = ({ title }: UnifiedSearchResult) => comparableTitle(title) === wanted;
  if (ordinary.some(hasWantedTitle)) return ordinary;

  let everything: UnifiedSearchResult[];
  try {
    everything = await fetchTmdbSearch(query, mediaType, true);
  } catch (error) {
    if (ordinary.length === 0) throw error;
    console.warn("TMDB adult search failed; using the ordinary results", error);
    return ordinary;
  }

  const ordinaryIds = new Set(ordinary.map(({ externalId }) => externalId));
  const adult = everything
    .filter(({ externalId }) => !ordinaryIds.has(externalId))
    .map((result) => ({ ...result, isAdult: true }));
  return ordinary.length === 0 ? adult : [...adult.filter(hasWantedTitle), ...ordinary];
}

/** The path of a person's photo, by their IMDb id. Null when TMDB has none, or doesn't know them. */
export async function findPersonPhoto(imdbId: string): Promise<string | null> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) throw new Error("TMDB_API_KEY is not configured");

  const url = new URL(`${TMDB_BASE_URL}/find/${encodeURIComponent(imdbId)}`);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("external_source", "imdb_id");
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: requestTimeout(),
  });
  if (!response.ok) throw new TmdbApiError(`TMDB person lookup failed with status ${response.status}`, response.status);

  const { person_results } = (await response.json()) as TmdbFindResponse;
  return person_results?.[0]?.profile_path ?? null;
}

/** Asks TMDB for something about a TV show. Null when TMDB doesn't have it. */
async function fetchAboutShow<Answer>(path: string, appended: string[] = []): Promise<Answer | null> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) throw new Error("TMDB_API_KEY is not configured");

  const url = new URL(`${TMDB_BASE_URL}/tv/${path}`);
  url.searchParams.set("api_key", apiKey);
  if (appended.length > 0) url.searchParams.set("append_to_response", appended.join(","));
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: requestTimeout(),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new TmdbApiError(`TMDB show lookup failed with status ${response.status}`, response.status);
  return (await response.json()) as Answer;
}

const fetchShowSeasons = (showId: string, seasonNumbers: number[]) =>
  fetchAboutShow<TmdbShowSeasons>(encodeURIComponent(showId), seasonNumbers.map((number) => `season/${number}`));

/** The show's alternate orders, without their episodes. */
export async function getTmdbEpisodeOrders(showId: string): Promise<TmdbEpisodeOrder[]> {
  const answer = await fetchAboutShow<{ results?: TmdbEpisodeOrder[] }>(`${encodeURIComponent(showId)}/episode_groups`);
  return answer?.results ?? [];
}

export const getTmdbEpisodeOrder = (orderId: string) =>
  fetchAboutShow<TmdbEpisodeOrder>(`episode_group/${encodeURIComponent(orderId)}`);

/** Every season of a show with its episodes, specials included. Null when TMDB doesn't have the show. */
export async function getTmdbSeasons(showId: string): Promise<TmdbSeason[] | null> {
  // Most shows fit in the first request. TMDB leaves out seasons that don't exist.
  const firstNumbers = Array.from({ length: MAX_APPENDED }, (_, number) => number);
  const show = await fetchShowSeasons(showId, firstNumbers);
  if (!show) return null;

  const seasons = show.seasons ?? [];
  const found: TmdbShowSeasons = { ...show };
  const laterNumbers = seasons.map(({ season_number }) => season_number).filter((number) => number >= MAX_APPENDED);
  for (let start = 0; start < laterNumbers.length; start += MAX_APPENDED) {
    Object.assign(found, await fetchShowSeasons(showId, laterNumbers.slice(start, start + MAX_APPENDED)));
  }
  return seasons.map((season) => ({ ...season, episodes: found[`season/${season.season_number}`]?.episodes ?? [] }));
}

/**
 * Fetches one movie or TV show by its TMDB id. Returns null when TMDB has no
 * such title; throws when TMDB can't be reached or isn't configured.
 */
export async function getTmdbDetails(
  id: string,
  mediaType: "MOVIE" | "TV",
): Promise<UnifiedSearchResult | null> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    throw new Error("TMDB_API_KEY is not configured");
  }

  const endpoint = mediaType === "MOVIE" ? "movie" : "tv";
  const url = new URL(`${TMDB_BASE_URL}/${endpoint}/${encodeURIComponent(id)}`);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("append_to_response", APPENDED[mediaType]);

  // Only called when adding a new title or refreshing one on request, so
  // it should see TMDB's current data rather than a cached copy.
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: requestTimeout(),
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new TmdbApiError(`TMDB details failed with status ${response.status}`, response.status);
  }

  return normalizeTmdbDetails((await response.json()) as TmdbDetails, mediaType);
}

import { languageCode, positiveInteger } from "@/lib/publication";
import type { ScreenDetails } from "@/types/media";
import type { TmdbDetails } from "./types";

// Shown across the top of a page, unlike a cover. TMDB has backdrops at 300, 780 and 1280.
const BACKDROP_BASE = "https://image.tmdb.org/t/p/w1280";
const RATING_COUNTRY = "US";
const THEATRICAL_RELEASE = 3;
const WIKIDATA_ID = /^Q\d+$/;

// TMDB's other statuses, such as "In Production", say nothing about whether more is coming.
const SHOW_STATUSES: Record<string, ScreenDetails["showStatus"]> = {
  "Returning Series": "Returning",
  Ended: "Ended",
  Canceled: "Ended",
};

const names = (entries: { name: string }[] = []) => entries.map(({ name }) => name);

/** The rating it had in theaters, because a later release can be a different cut. */
function movieCertification({ release_dates }: TmdbDetails): string | null {
  const releases = release_dates?.results.find(({ iso_3166_1 }) => iso_3166_1 === RATING_COUNTRY)?.release_dates ?? [];
  const rated = releases.filter(({ certification }) => certification?.trim());
  const release = rated.find(({ type }) => type === THEATRICAL_RELEASE) ?? rated[0];
  return release?.certification?.trim() ?? null;
}

const showCertification = ({ content_ratings }: TmdbDetails): string | null =>
  content_ratings?.results.find(({ iso_3166_1 }) => iso_3166_1 === RATING_COUNTRY)?.rating?.trim() || null;

/** The middle length in season 1, so that a long first or last episode doesn't count for the rest. */
function episodeRuntime(details: TmdbDetails): number | null {
  const stated = positiveInteger(details.episode_run_time?.[0]);
  if (stated) return stated;
  const lengths = (details["season/1"]?.episodes ?? [])
    .flatMap(({ runtime }) => positiveInteger(runtime) ?? [])
    .sort((a, b) => a - b);
  return lengths[Math.floor(lengths.length / 2)] ?? null;
}

/** What only movies and TV shows have, from a TMDB details response. */
export function readScreenDetails(details: TmdbDetails, mediaType: "MOVIE" | "TV"): ScreenDetails {
  const isShow = mediaType === "TV";
  const title = isShow ? details.name : details.title;
  const originalTitle = (isShow ? details.original_name : details.original_title)?.trim();
  const companies = names(details.production_companies);
  const networks = names(details.networks);
  const { tvdb_id, wikidata_id } = details.external_ids ?? {};
  return {
    runtimeMinutes: isShow ? episodeRuntime(details) : positiveInteger(details.runtime),
    studios: isShow && networks.length > 0 ? networks : companies,
    countries: names(details.production_countries),
    language: languageCode(details.original_language),
    certification: isShow ? showCertification(details) : movieCertification(details),
    originalTitle: originalTitle && originalTitle !== title?.trim() ? originalTitle : null,
    tagline: details.tagline?.trim() || null,
    backdropUrl: details.backdrop_path ? `${BACKDROP_BASE}${details.backdrop_path}` : null,
    tvdbId: tvdb_id ? String(tvdb_id) : null,
    wikidataId: wikidata_id && WIKIDATA_ID.test(wikidata_id) ? wikidata_id : null,
    showStatus: isShow ? (SHOW_STATUSES[details.status ?? ""] ?? null) : null,
  };
}

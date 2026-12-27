import type { Episode, MediaItem, Season } from "@prisma/client";
import { getTmdbSeasons } from "@/lib/external-apis/tmdb";
import type { TmdbEpisode, TmdbSeason } from "@/lib/external-apis/types";
import { toPlot } from "@/lib/plot";
import { prisma } from "@/lib/prisma";
import { splitLongSeasons } from "@/lib/split-seasons";

const DAY_MS = 24 * 60 * 60 * 1000;
const RECHECK_AFTER_DAYS = 7;
// TMDB's terms allow keeping its data for six months at most.
const RECHECK_ENDED_AFTER_DAYS = 150;
// Leaves a scheduled run, which gets five minutes, time to finish.
const TIME_LIMIT_MS = 4 * 60 * 1000;
// TMDB allows about 40 requests a second.
const SHOW_INTERVAL_MS = 200;
// One show can fail on its own. Several in a row mean TMDB is down or not configured.
const MAX_FAILURES_IN_A_ROW = 3;

type Show = Pick<MediaItem, "id" | "externalId">;

export interface ShowEpisodesSummary {
  checked: number;
  episodes: number;
}

export const isShowOnTmdb = ({ source, mediaType }: Pick<MediaItem, "source" | "mediaType">) =>
  source === "TMDB" && mediaType === "TV";

const toDate = (date: string | null | undefined) => (date ? new Date(date) : null);

const seasonRow = (season: TmdbSeason, mediaItemId: string, checkedAt: Date): Season => ({
  tmdbId: season.id,
  mediaItemId,
  number: season.season_number,
  name: season.name?.trim() || (season.season_number === 0 ? "Specials" : `Season ${season.season_number}`),
  overview: toPlot(season.overview ?? null, "TV"),
  airDate: toDate(season.air_date),
  posterPath: season.poster_path ?? null,
  checkedAt,
});

const episodeRow = (episode: TmdbEpisode, seasonId: number): Episode => ({
  tmdbId: episode.id,
  seasonId,
  number: episode.episode_number,
  name: episode.name?.trim() || `Episode ${episode.episode_number}`,
  overview: toPlot(episode.overview ?? null, "TV"),
  airDate: toDate(episode.air_date),
  // No episode lasts 0 minutes, so that means unknown too.
  runtimeMinutes: episode.runtime || null,
});

const isSameEpisode = (a: Episode, b: Episode) =>
  a.seasonId === b.seasonId &&
  a.number === b.number &&
  a.name === b.name &&
  a.overview === b.overview &&
  a.airDate?.getTime() === b.airDate?.getTime() &&
  a.runtimeMinutes === b.runtimeMinutes;

/**
 * Deletes what TMDB no longer lists, except what someone rated or corrected. It runs after everything else
 * is stored, so that an episode moved out of a dropped season isn't deleted with it.
 */
function removeDropped(show: Show, seasons: Season[], episodes: Episode[]) {
  return [
    prisma.episode.deleteMany({
      where: {
        season: { mediaItemId: show.id },
        tmdbId: { notIn: episodes.map(({ tmdbId }) => tmdbId) },
        edits: { none: {} },
      },
    }),
    prisma.season.deleteMany({
      where: {
        mediaItemId: show.id,
        tmdbId: { notIn: seasons.map(({ tmdbId }) => tmdbId) },
        edits: { none: {} },
        // One kept for its edits needs its season.
        episodes: { none: {} },
      },
    }),
  ];
}

/**
 * Makes a show's stored seasons and episodes match TMDB's, and returns how many episodes
 * TMDB lists. When TMDB lists none, what's stored stays.
 */
export async function updateShowEpisodes(show: Show, now = new Date()): Promise<number> {
  const listed = await getTmdbSeasons(show.externalId);
  if (!listed?.length) return 0;
  const found = await splitLongSeasons(show, listed);

  const seasons = found.map((season) => seasonRow(season, show.id, now));
  const episodes = found.flatMap((season) => (season.episodes ?? []).map((episode) => episodeRow(episode, season.id)));
  const stored = await prisma.episode.findMany({ where: { season: { mediaItemId: show.id } } });
  const storedById = new Map(stored.map((episode) => [episode.tmdbId, episode]));
  const changed = episodes.filter((episode) => {
    const earlier = storedById.get(episode.tmdbId);
    return earlier && !isSameEpisode(earlier, episode);
  });

  await prisma.$transaction([
    ...seasons.map((season) => prisma.season.upsert({ where: { tmdbId: season.tmdbId }, create: season, update: season })),
    prisma.episode.createMany({ data: episodes.filter(({ tmdbId }) => !storedById.has(tmdbId)), skipDuplicates: true }),
    ...changed.map((episode) => prisma.episode.update({ where: { tmdbId: episode.tmdbId }, data: episode })),
    ...removeDropped(show, seasons, episodes),
  ]);
  return episodes.length;
}

/** The shows never asked about first, then whichever has waited longest. */
async function findDueShows(now: Date): Promise<Show[]> {
  const shows = await prisma.mediaItem.findMany({
    where: { source: "TMDB", mediaType: "TV", progress: { some: {} } },
    select: {
      id: true,
      externalId: true,
      showStatus: true,
      // The latest, because a season TMDB dropped keeps its old date.
      seasons: { select: { checkedAt: true }, orderBy: { checkedAt: "desc" }, take: 1 },
    },
  });
  return shows
    .map((show) => ({ ...show, checkedAt: show.seasons[0]?.checkedAt.getTime() ?? 0 }))
    .filter(({ checkedAt, showStatus }) => {
      const days = showStatus === "Ended" ? RECHECK_ENDED_AFTER_DAYS : RECHECK_AFTER_DAYS;
      return checkedAt <= now.getTime() - days * DAY_MS;
    })
    .sort((a, b) => a.checkedAt - b.checkedAt);
}

/** Updates the seasons and episodes of the shows that are due. The next run carries on where this one stops. */
export async function updateEpisodes(now = new Date()): Promise<ShowEpisodesSummary> {
  const summary: ShowEpisodesSummary = { checked: 0, episodes: 0 };
  const stopAt = Date.now() + TIME_LIMIT_MS;
  let failuresInARow = 0;

  for (const show of await findDueShows(now)) {
    if (Date.now() >= stopAt || failuresInARow === MAX_FAILURES_IN_A_ROW) break;
    try {
      summary.episodes += await updateShowEpisodes(show, now);
      summary.checked += 1;
      failuresInARow = 0;
    } catch (error) {
      console.warn(`Couldn't update the episodes of TMDB show ${show.externalId}`, error);
      failuresInARow += 1;
    }
    await new Promise((resolve) => setTimeout(resolve, SHOW_INTERVAL_MS));
  }
  return summary;
}

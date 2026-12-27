import type { Prisma } from "@prisma/client";
import type { SeasonEpisode, ShowSeason } from "@/types/media";

// TMDB has posters at other widths too. They show at up to 224, so this stays sharp on phones.
const POSTER_BASE = "https://image.tmdb.org/t/p/w500";

/** A season with this user's edits to it, of which there is at most one row. */
export const seasonSelect = (progressId: string) =>
  ({
    tmdbId: true,
    number: true,
    name: true,
    overview: true,
    airDate: true,
    posterPath: true,
    edits: { where: { progressId } },
    _count: { select: { episodes: true } },
  }) satisfies Prisma.SeasonSelect;

/** The same for an episode. */
export const episodeSelect = (progressId: string) =>
  ({
    tmdbId: true,
    number: true,
    name: true,
    overview: true,
    airDate: true,
    runtimeMinutes: true,
    edits: { where: { progressId } },
  }) satisfies Prisma.EpisodeSelect;

type SeasonRow = Prisma.SeasonGetPayload<{ select: ReturnType<typeof seasonSelect> }>;
type EpisodeRow = Prisma.EpisodeGetPayload<{ select: ReturnType<typeof episodeSelect> }>;

const toIso = (date: Date | null | undefined) => date?.toISOString() ?? null;

/** The details with the user's corrections in place, and what each corrected one was. */
function correct<Details extends object>(details: Details, corrections: { [Key in keyof Details]: Details[Key] | null | undefined }) {
  const corrected = (Object.keys(details) as (keyof Details)[]).filter((key) => (corrections[key] ?? null) !== null);
  const pick = (source: { [Key in keyof Details]: unknown }) =>
     Object.fromEntries(corrected.map((key) => [key, source[key]])) as Partial<Details>;
  return { ...details, ...pick(corrections), automatic: pick(details) };
}

export function toShowSeason({ tmdbId, posterPath, edits: [edit], _count, ...season }: SeasonRow): ShowSeason {
  return {
    id: tmdbId,
    rating: edit?.rating ?? null,
    episodeCount: _count.episodes,
    ...correct(
      { ...season, airDate: toIso(season.airDate), posterUrl: posterPath && `${POSTER_BASE}${posterPath}` },
      {
        number: edit?.numberOverride,
        name: edit?.nameOverride,
        overview: edit?.overviewOverride,
        airDate: toIso(edit?.airDateOverride),
        posterUrl: edit?.coverUrlOverride,
      },
    ),
  };
}

export function toSeasonEpisode({ tmdbId, edits: [edit], ...episode }: EpisodeRow): SeasonEpisode {
  return {
    id: tmdbId,
    rating: edit?.rating ?? null,
    originalTitle: edit?.originalTitle ?? null,
    englishTitle: edit?.englishTitle ?? null,
    ...correct(
      { ...episode, airDate: toIso(episode.airDate) },
      {
        number: edit?.numberOverride,
        name: edit?.nameOverride,
        overview: edit?.overviewOverride,
        airDate: toIso(edit?.airDateOverride),
        runtimeMinutes: edit?.runtimeOverride,
      },
    ),
  };
}

/** Sorted here because the user can correct a number. */
export const byNumber = (a: { number: number; id: number }, b: { number: number; id: number }) =>
  a.number - b.number || a.id - b.id;

/** Whether an edit leaves nothing worth a row. */
export const isBlankEdit = (edit: object) => Object.values(edit).every((value) => value === null);

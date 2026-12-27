import { MAX_PART_NUMBER, MAX_RUNTIME_MINUTES, type SeasonEpisode, type ShowSeason } from "@/types/media";

type Part = Pick<SeasonEpisode, "number" | "name" | "airDate" | "overview" | "rating">;

const readPart = ({ number, name, airDate, overview, rating }: Part) => ({
  number: String(number),
  name,
  airDate: airDate?.slice(0, 10) ?? "",
  overview: overview ?? "",
  rating,
});

/** A season as its form edits it: everything but the rating as text. */
export const readSeason = (season: ShowSeason) => ({ ...readPart(season), posterUrl: season.posterUrl ?? "" });

/** An episode, on the same terms. */
export const readEpisode = (episode: SeasonEpisode) => ({
  ...readPart(episode),
  runtime: episode.runtimeMinutes?.toString() ?? "",
  originalTitle: episode.originalTitle ?? "",
  englishTitle: episode.englishTitle ?? "",
});

export type SeasonFields = ReturnType<typeof readSeason>;
export type EpisodeFields = ReturnType<typeof readEpisode>;

/** What TMDB says, before any correction. */
export const automaticSeason = (season: ShowSeason) => readSeason({ ...season, ...season.automatic });
export const automaticEpisode = (episode: SeasonEpisode) => readEpisode({ ...episode, ...episode.automatic });

/** A field left blank, or matching TMDB's, keeps following it. */
const correct = (value: string, automatic: string) => (value.trim() === automatic.trim() ? null : value.trim() || null);
const toNumber = (text: string | null) => (text === null ? null : Number(text));

const partCorrections = (fields: ReturnType<typeof readPart>, automatic: ReturnType<typeof readPart>) => ({
  rating: fields.rating,
  numberOverride: toNumber(correct(fields.number, automatic.number)),
  nameOverride: correct(fields.name, automatic.name),
  airDateOverride: correct(fields.airDate, automatic.airDate),
  overviewOverride: correct(fields.overview, automatic.overview),
});

/** The rating and corrections, as the API takes them. */
export function toSeasonEdit(fields: SeasonFields, season: ShowSeason) {
  const automatic = automaticSeason(season);
  return { ...partCorrections(fields, automatic), coverUrlOverride: correct(fields.posterUrl, automatic.posterUrl) };
}

export function toEpisodeEdit(fields: EpisodeFields, episode: SeasonEpisode) {
  const automatic = automaticEpisode(episode);
  return {
    ...partCorrections(fields, automatic),
    runtimeOverride: toNumber(correct(fields.runtime, automatic.runtime)),
    originalTitle: fields.originalTitle.trim() || null,
    englishTitle: fields.englishTitle.trim() || null,
  };
}

/** Keeps the digits, without leading zeros. "0" stays, because specials are season 0. */
const onlyDigits = (text: string, max: number) =>
  text.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, String(max).length);
export const onlyPartNumber = (text: string) => onlyDigits(text, MAX_PART_NUMBER);
export const onlyRuntime = (text: string) => onlyDigits(text, MAX_RUNTIME_MINUTES).replace(/^0$/, "");

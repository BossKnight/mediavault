import { getTmdbEpisodeOrder, getTmdbEpisodeOrders } from "@/lib/external-apis/tmdb";
import type { TmdbEpisode, TmdbEpisodeOrder, TmdbSeason } from "@/lib/external-apis/types";
import { prisma } from "@/lib/prisma";

// TMDB's number for orders that follow how a show was made. Others follow the story, a DVD set or a director's cut.
const PRODUCTION = 6;
// Up to three digits, which keeps the ids made below apart.
const SEASON_NAME = /^season (\d{1,3})$/i;
const SPECIALS = 0;

/** An id for a season TMDB has none for. TMDB's are positive, and this stays the same however often the show is read. */
const madeSeasonId = (showId: string, number: number) => -(Number(showId) * 1000 + number);

function readSeasonNumber(name: string | null | undefined): number | null {
  const trimmed = name?.trim() ?? "";
  if (/^specials$/i.test(trimmed)) return SPECIALS;
  const digits = SEASON_NAME.exec(trimmed)?.[1];
  return digits ? Number(digits) : null;
}

/** An order's episode ids by season number, or null when its parts aren't seasons. */
function readParts({ groups = [] }: TmdbEpisodeOrder): Map<number, number[]> | null {
  const parts = new Map<number, number[]>();
  for (const { name, episodes = [] } of groups) {
    const number = readSeasonNumber(name);
    if (number === null || parts.has(number)) return null;
    parts.set(number, [...episodes].sort((a, b) => a.order - b.order).map(({ id }) => id));
  }
  return parts;
}

/**
 * The show's seasons as an alternate order splits them, or null when the order doesn't suit it: its parts must be
 * seasons, include the ones needed, and hold every regular episode.
 */
export function splitSeasons(
  showId: string,
  seasons: TmdbSeason[],
  order: TmdbEpisodeOrder,
  neededNumbers: number[],
): TmdbSeason[] | null {
  const parts = readParts(order);
  if (!parts || neededNumbers.some((number) => !parts.get(number)?.length)) return null;

  const placed = new Set([...parts.values()].flat());
  const isLeftOut = ({ id }: TmdbEpisode) => !placed.has(id);
  const episodesOf = (season: TmdbSeason) => season.episodes ?? [];
  const regular = seasons.filter(({ season_number }) => season_number !== SPECIALS).flatMap(episodesOf);
  const isNew = (episode: TmdbEpisode) => regular.indexOf(episode) > regular.findLastIndex((other) => !isLeftOut(other));
  // TMDB's users add new episodes to the show before they add them to its orders.
  const newEpisodes = regular.filter((episode) => isLeftOut(episode) && isNew(episode));
  if (regular.some((episode) => isLeftOut(episode) && !isNew(episode))) return null;

  const specials = seasons.find(({ season_number }) => season_number === SPECIALS);
  const extras = new Map([
    [SPECIALS, specials ? episodesOf(specials).filter(isLeftOut) : []],
    [Math.max(...parts.keys()), newEpisodes],
  ]);
  const episodesById = new Map(seasons.flatMap(episodesOf).map((episode) => [episode.id, episode]));
  const numbers = [...new Set([...(specials ? [SPECIALS] : []), ...parts.keys()])].sort((a, b) => a - b);

  return numbers.map((number) => {
    const inOrder = (parts.get(number) ?? []).flatMap((id) => episodesById.get(id) ?? []);
    const episodes = [...inOrder, ...(extras.get(number) ?? [])].map((episode, index) => ({
      ...episode,
      episode_number: index + 1,
    }));
    const listed = seasons.find(({ season_number }) => season_number === number);
    // A season TMDB lists keeps its id, and with it the user's rating and corrections.
    return listed
      ? { ...listed, episodes }
      : { id: madeSeasonId(showId, number), season_number: number, air_date: episodes[0]?.air_date, episodes };
  });
}

/** The seasons that should be there: the ones someone owns, and the ones split off before. */
async function findNeededNumbers(mediaItemId: string): Promise<number[]> {
  const [copies, madeSeasons] = await Promise.all([
    prisma.copy.findMany({ where: { progress: { mediaItemId } }, select: { seasons: true } }),
    // Otherwise parting with a copy would undo the split, and leave edits to those seasons without episodes.
    prisma.season.findMany({ where: { mediaItemId, tmdbId: { lt: 0 } }, select: { number: true } }),
  ]);
  return [...copies.flatMap(({ seasons }) => seasons), ...madeSeasons.map(({ number }) => number)];
}

/**
 * TMDB keeps some shows, mostly anime, as one long season. When that leaves out a season someone owns, this splits the
 * show by the alternate order that has it. Any other show, or one without such an order, stays as TMDB lists it.
 */
export async function splitLongSeasons(
  show: { id: string; externalId: string },
  seasons: TmdbSeason[],
): Promise<TmdbSeason[]> {
  const listedNumbers = seasons.map(({ season_number }) => season_number);
  const missing = (await findNeededNumbers(show.id)).filter((number) => !listedNumbers.includes(number));
  if (missing.length === 0) return seasons;

  for (const { id, type } of await getTmdbEpisodeOrders(show.externalId)) {
    if (type !== PRODUCTION) continue;
    const order = await getTmdbEpisodeOrder(id);
    const split = order && splitSeasons(show.externalId, seasons, order, missing);
    if (split) return split;
  }
  return seasons;
}

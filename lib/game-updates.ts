import type { MediaItem } from "@prisma/client";
import { isBoxCover } from "@/lib/covers";
import { rawgIdOf } from "@/lib/external-apis/game-versions";
import { findBoxDetails } from "@/lib/external-apis/igdb";
import { isIgdbConfigured } from "@/lib/external-apis/igdb-client";
import { getIgdbDetails } from "@/lib/external-apis/igdb-games";
import { getRawgDetails } from "@/lib/external-apis/rawg";
import { prisma } from "@/lib/prisma";
import type { UnifiedSearchResult } from "@/types/media";

// Over three minutes of requests, within a scheduled run's five.
const MAX_GAMES = 400;
// Leaves a scheduled run time to finish its last game.
const TIME_LIMIT_MS = 4 * 60 * 1000;
// IGDB allows 4 requests a second, and a game can take two.
const REQUEST_INTERVAL_MS = 500;
// One lookup can fail on its own. Several in a row mean IGDB is down, and asking on would only waste the run.
const MAX_FAILURES_IN_A_ROW = 3;
// Long enough for a brief problem at IGDB to pass before it counts as being down.
const FAILURE_PAUSE_MS = 10 * 1000;

export interface GameUpdateSummary {
  checked: number;
  // Games that got a box cover.
  updated: number;
  // Games whose series was looked up, whether or not they have one.
  grouped: number;
  // Games whose publisher was looked up, whether or not it's known.
  published: number;
  // The same for developers.
  developed: number;
  // The same for ESRB ratings, which are looked up with the Metacritic scores.
  rated: number;
  // Games skipped because IGDB gave an error. They keep their blanks, so the next run asks again.
  failed: number;
}

const gameSelect = {
  id: true,
  source: true,
  externalId: true,
  title: true,
  releaseDate: true,
  coverUrl: true,
  seriesName: true,
  publisher: true,
  creator: true,
  esrbRating: true,
  updatedAt: true,
} as const;
type Game = Pick<MediaItem, keyof typeof gameSelect>;

const needsSeries = ({ seriesName }: Game) => seriesName === null;
// IGDB's own games bring their cover along, and matching a Japanese release by title could find the American box.
const needsCover = ({ source, coverUrl }: Game) => source === "RAWG" && !isBoxCover(coverUrl);

const needsPublisher = ({ publisher }: Game) => publisher === null;
const needsDeveloper = ({ creator }: Game) => creator === null;
const needsRating = ({ esrbRating }: Game) => esrbRating === null;
const needsDetails = (game: Game) => needsPublisher(game) || needsDeveloper(game) || needsRating(game);

const lookUp = (game: Game) =>
  game.source === "IGDB"
    ? getIgdbDetails(game.externalId)
    : findBoxDetails({ ...game, releaseDate: game.releaseDate?.toISOString() ?? null });

/** Series and details are each asked about once, and a series changes how the vault is sorted. */
const lookupPriority = (game: Game) => Number(needsSeries(game)) * 2 + Number(needsDetails(game));

type Found = Awaited<ReturnType<typeof lookUp>>;

type Details = Pick<Game, "publisher" | "creator" | "esrbRating"> & Pick<UnifiedSearchResult, "metacriticScores" | "metacriticScore">;

/** The details a game lacks. Empty when nobody knows one, so it's only asked about once. */
const missingDetails = (game: Game, known: Partial<Details> | null) => ({
  ...(needsPublisher(game) && { publisher: known?.publisher ?? "" }),
  ...(needsDeveloper(game) && { creator: known?.creator ?? "" }),
  ...(needsRating(game) && {
    esrbRating: known?.esrbRating ?? "",
    ...(typeof known?.metacriticScore === "number" && { metacriticScore: known.metacriticScore }),
    ...(known?.metacriticScores?.length && { metacriticScores: known.metacriticScores }),
  }),
});

/**
 * RAWG knows a game stored from it by id, so its answer comes before IGDB's, which
 * is matched by title. ESRB ratings are the exception: RAWG's are often wrong, such as
 * Adults Only for a Mature game. Nothing when RAWG couldn't say, to ask again another day.
 */
async function findDetails(game: Game, found: Found) {
  if (game.source !== "RAWG") return missingDetails(game, found);
  try {
    const details = await getRawgDetails(rawgIdOf(game.externalId));
    return missingDetails(game, {
      publisher: details?.publisher ?? found?.publisher,
      creator: details?.creator ?? found?.creator,
      esrbRating: found?.esrbRating ?? details?.esrbRating,
      metacriticScores: details?.metacriticScores,
      metacriticScore: details?.metacriticScore,
    });
  } catch (error) {
    console.warn(`Couldn't look up the details of RAWG ${game.externalId}`, error);
    return {};
  }
}

/** The columns to change. A game IGDB doesn't have is saved as having no series, so it's only asked about once. */
async function changesFor(game: Game, found: Found) {
  const details = needsDetails(game) ? await findDetails(game, found) : {};
  const originalReleaseDate = found?.originalReleaseDate;
  return {
    ...(needsCover(game) && found?.coverUrl ? { coverUrl: found.coverUrl } : {}),
    ...(needsSeries(game) ? { seriesName: found?.seriesName ?? "" } : {}),
    ...(needsSeries(game) && originalReleaseDate ? { originalReleaseDate: new Date(originalReleaseDate) } : {}),
    ...details,
  };
}

/** The games someone owns or wants that lack something, the ones that lack the most important details first. */
async function findIncompleteGames(): Promise<Game[]> {
  const games = await prisma.mediaItem.findMany({
    where: { source: { in: ["RAWG", "IGDB"] }, mediaType: "GAME", progress: { some: {} } },
    select: gameSelect,
    orderBy: { createdAt: "desc" },
  });
  return (
    games
      .filter((game) => needsSeries(game) || needsDetails(game) || needsCover(game))
      // Games IGDB has no cover for come up every day, and mustn't hold up the rest.
      .toSorted((a, b) => lookupPriority(b) - lookupPriority(a))
  );
}

/** Saves what was found for a game and counts it. */
async function saveFound(game: Game, found: Found, summary: GameUpdateSummary): Promise<void> {
  const changes = await changesFor(game, found);
  summary.checked += 1;
  if (Object.keys(changes).length === 0) return;

  // updatedAt says how old the provider's details are, and those haven't changed.
  await prisma.mediaItem.updateMany({ where: { id: game.id }, data: { ...changes, updatedAt: game.updatedAt } });
  summary.updated += Number("coverUrl" in changes);
  summary.grouped += Number("seriesName" in changes);
  summary.published += Number("publisher" in changes);
  summary.developed += Number("creator" in changes);
  summary.rated += Number("esrbRating" in changes);
}

const waitUntil = (time: number) => new Promise((resolve) => setTimeout(resolve, Math.max(0, time - Date.now())));

/**
 * Finds what's missing for the games someone owns or wants: box covers, the series
 * they sort with, makers, ESRB ratings and Metacritic scores. Those are games added before each was kept, while
 * a provider was down, or before it listed them. A game IGDB gives an error for is skipped.
 * Throws when IGDB is down, so that the run is recorded as failed. What was saved before that stays.
 */
export async function updateGames(): Promise<GameUpdateSummary> {
  const summary: GameUpdateSummary = { checked: 0, updated: 0, grouped: 0, published: 0, developed: 0, rated: 0, failed: 0 };
  if (!isIgdbConfigured()) return summary;

  const incomplete = await findIncompleteGames();
  const stopAt = Date.now() + TIME_LIMIT_MS;
  let failuresInARow = 0;

  for (const game of incomplete.slice(0, MAX_GAMES)) {
    if (Date.now() >= stopAt) break;
    const nextRequestAt = Date.now() + REQUEST_INTERVAL_MS;

    // Only the lookup is caught. A database error isn't about one game, so it still ends the run.
    let found: Found;
    try {
      found = await lookUp(game);
    } catch (error) {
      console.warn(`Couldn't look up ${game.source} game ${game.externalId} on IGDB`, error);
      summary.failed += 1;
      failuresInARow += 1;
      if (failuresInARow === MAX_FAILURES_IN_A_ROW) {
        throw new Error(`IGDB is down. Stopped with ${summary.checked} checked. ${String(error)}`, { cause: error });
      }
      await waitUntil(Date.now() + FAILURE_PAUSE_MS);
      continue;
    }

    failuresInARow = 0;
    await saveFound(game, found, summary);
    await waitUntil(nextRequestAt);
  }
  return summary;
}

import type { MediaItem } from "@prisma/client";
import { isBoxCover } from "@/lib/covers";
import { rawgIdOf } from "@/lib/external-apis/game-versions";
import { findBoxDetails } from "@/lib/external-apis/igdb";
import { isIgdbConfigured } from "@/lib/external-apis/igdb-client";
import { getIgdbDetails } from "@/lib/external-apis/igdb-games";
import { getRawgDetails } from "@/lib/external-apis/rawg";
import { prisma } from "@/lib/prisma";

// Over three minutes of requests, within a scheduled run's five.
const MAX_GAMES = 400;
// Leaves a scheduled run time to finish its last game.
const TIME_LIMIT_MS = 4 * 60 * 1000;
// IGDB allows 4 requests a second, and a game can take two.
const REQUEST_INTERVAL_MS = 500;

export interface GameUpdateSummary {
  checked: number;
  // Games that got a box cover.
  updated: number;
  // Games whose series was looked up, whether or not they have one.
  grouped: number;
  // Games whose publisher was looked up, whether or not it's known.
  published: number;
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
  updatedAt: true,
} as const;
type Game = Pick<MediaItem, keyof typeof gameSelect>;

const needsSeries = ({ seriesName }: Game) => seriesName === null;
// IGDB's own games bring their cover along, and matching a Japanese release by title could find the American box.
const needsCover = ({ source, coverUrl }: Game) => source === "RAWG" && !isBoxCover(coverUrl);

const needsPublisher = ({ publisher }: Game) => publisher === null;

const lookUp = (game: Game) =>
  game.source === "IGDB"
    ? getIgdbDetails(game.externalId)
    : findBoxDetails({ ...game, releaseDate: game.releaseDate?.toISOString() ?? null });

/** Series and publishers are each asked about once, and a series changes how the vault is sorted. */
const lookupPriority = (game: Game) => Number(needsSeries(game)) * 2 + Number(needsPublisher(game));

type Found = Awaited<ReturnType<typeof lookUp>>;

/**
 * RAWG knows a game stored from it by id, so its answer comes before IGDB's, which
 * is matched by title. Empty when neither knows. Undefined when RAWG couldn't say, to ask again another day.
 */
async function findPublisher(game: Game, found: Found): Promise<string | undefined> {
  if (game.source !== "RAWG") return found?.publisher ?? "";
  try {
    const details = await getRawgDetails(rawgIdOf(game.externalId));
    return details?.publisher ?? found?.publisher ?? "";
  } catch (error) {
    console.warn(`Couldn't look up the publisher of RAWG ${game.externalId}`, error);
    return undefined;
  }
}

/** The columns to change. A game IGDB doesn't have is saved as having no series, so it's only asked about once. */
async function changesFor(game: Game, found: Found) {
  const publisher = needsPublisher(game) ? await findPublisher(game, found) : undefined;
  const originalReleaseDate = found?.originalReleaseDate;
  return {
    ...(needsCover(game) && found?.coverUrl ? { coverUrl: found.coverUrl } : {}),
    ...(needsSeries(game) ? { seriesName: found?.seriesName ?? "" } : {}),
    ...(needsSeries(game) && originalReleaseDate ? { originalReleaseDate: new Date(originalReleaseDate) } : {}),
    ...(publisher === undefined ? {} : { publisher }),
  };
}

/**
 * Finds what's missing for the games someone owns or wants: box covers, the series
 * they sort with, and publishers. Those are games added before each was kept, while
 * a provider was down, or before it listed them.
 */
export async function updateGames(): Promise<GameUpdateSummary> {
  const summary: GameUpdateSummary = { checked: 0, updated: 0, grouped: 0, published: 0 };
  if (!isIgdbConfigured()) return summary;

  const games = await prisma.mediaItem.findMany({
    where: { source: { in: ["RAWG", "IGDB"] }, mediaType: "GAME", progress: { some: {} } },
    select: gameSelect,
    orderBy: { createdAt: "desc" },
  });
  const incomplete = games
    .filter((game) => needsSeries(game) || needsPublisher(game) || needsCover(game))
    // Games IGDB has no cover for come up every day, and mustn't hold up the rest.
    .toSorted((a, b) => lookupPriority(b) - lookupPriority(a));

  const stopAt = Date.now() + TIME_LIMIT_MS;
  for (const game of incomplete.slice(0, MAX_GAMES)) {
    if (Date.now() >= stopAt) break;
    const nextRequestAt = Date.now() + REQUEST_INTERVAL_MS;
    const changes = await changesFor(game, await lookUp(game));
    summary.checked += 1;
    if (Object.keys(changes).length > 0) {
      // updatedAt says how old the provider's details are, and those haven't changed.
      await prisma.mediaItem.updateMany({ where: { id: game.id }, data: { ...changes, updatedAt: game.updatedAt } });
      summary.updated += Number("coverUrl" in changes);
      summary.grouped += Number("seriesName" in changes);
      summary.published += Number("publisher" in changes);
    }
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, nextRequestAt - Date.now())));
  }
  return summary;
}

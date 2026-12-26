import type { MediaItem } from "@prisma/client";
import { isBoxCover } from "@/lib/covers";
import { findCoverAndSeries } from "@/lib/external-apis/igdb";
import { isIgdbConfigured } from "@/lib/external-apis/igdb-client";
import { getIgdbDetails } from "@/lib/external-apis/igdb-games";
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
}

const gameSelect = {
  id: true,
  source: true,
  externalId: true,
  title: true,
  releaseDate: true,
  coverUrl: true,
  seriesName: true,
  updatedAt: true,
} as const;
type Game = Pick<MediaItem, keyof typeof gameSelect>;

const needsSeries = ({ seriesName }: Game) => seriesName === null;
// IGDB's own games bring their cover along, and matching a Japanese release by title could find the American box.
const needsCover = ({ source, coverUrl }: Game) => source === "RAWG" && !isBoxCover(coverUrl);

const lookUp = (game: Game) =>
  game.source === "IGDB"
    ? getIgdbDetails(game.externalId)
    : findCoverAndSeries({ ...game, releaseDate: game.releaseDate?.toISOString() ?? null });

/** The columns to change. A game IGDB doesn't have is saved as having no series, so it's only asked about once. */
function changesFor(game: Game, found: Awaited<ReturnType<typeof lookUp>>) {
  const originalReleaseDate = found?.originalReleaseDate;
  return {
    ...(needsCover(game) && found?.coverUrl ? { coverUrl: found.coverUrl } : {}),
    ...(needsSeries(game) ? { seriesName: found?.seriesName ?? "" } : {}),
    ...(needsSeries(game) && originalReleaseDate ? { originalReleaseDate: new Date(originalReleaseDate) } : {}),
  };
}

/**
 * Finds what's missing for the games someone owns or wants: box covers, and the
 * series they sort with. Those are games added before IGDB was used for either,
 * while it was down, or before it listed them.
 */
export async function updateGames(): Promise<GameUpdateSummary> {
  const summary: GameUpdateSummary = { checked: 0, updated: 0, grouped: 0 };
  if (!isIgdbConfigured()) return summary;

  const games = await prisma.mediaItem.findMany({
    where: { source: { in: ["RAWG", "IGDB"] }, mediaType: "GAME", progress: { some: {} } },
    select: gameSelect,
    orderBy: { createdAt: "desc" },
  });
  const incomplete = games
    .filter((game) => needsSeries(game) || needsCover(game))
    // Games IGDB has no cover for come up every day, and mustn't hold up the rest.
    .toSorted((a, b) => Number(needsSeries(b)) - Number(needsSeries(a)));

  const stopAt = Date.now() + TIME_LIMIT_MS;
  for (const game of incomplete.slice(0, MAX_GAMES)) {
    if (Date.now() >= stopAt) break;
    const nextRequestAt = Date.now() + REQUEST_INTERVAL_MS;
    const changes = changesFor(game, await lookUp(game));
    summary.checked += 1;
    if (Object.keys(changes).length > 0) {
      // updatedAt says how old the provider's details are, and those haven't changed.
      await prisma.mediaItem.updateMany({ where: { id: game.id }, data: { ...changes, updatedAt: game.updatedAt } });
      summary.updated += Number("coverUrl" in changes);
      summary.grouped += Number("seriesName" in changes);
    }
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, nextRequestAt - Date.now())));
  }
  return summary;
}

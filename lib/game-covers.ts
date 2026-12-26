import { isBoxCover } from "@/lib/covers";
import { findBoxCover } from "@/lib/external-apis/igdb";
import { isIgdbConfigured } from "@/lib/external-apis/igdb-client";
import { prisma } from "@/lib/prisma";

// Over three minutes of requests, within a scheduled run's five.
const MAX_GAMES = 400;
// IGDB allows 4 requests a second, and a game can take two.
const REQUEST_INTERVAL_MS = 500;

export interface CoverUpdateSummary {
  checked: number;
  updated: number;
}

/**
 * Finds box covers for the games someone owns or wants that don't have one:
 * games added before IGDB was used, while it was down, or before it listed them.
 */
export async function updateGameCovers(): Promise<CoverUpdateSummary> {
  const summary: CoverUpdateSummary = { checked: 0, updated: 0 };
  if (!isIgdbConfigured()) return summary;

  const games = await prisma.mediaItem.findMany({
    // IGDB's own games bring their cover along, and matching a Japanese release by title could find the American box.
    where: { source: "RAWG", mediaType: "GAME", progress: { some: {} } },
    select: { id: true, title: true, releaseDate: true, coverUrl: true, updatedAt: true },
    orderBy: { createdAt: "desc" },
  });

  for (const game of games.filter(({ coverUrl }) => !isBoxCover(coverUrl)).slice(0, MAX_GAMES)) {
    const nextRequestAt = Date.now() + REQUEST_INTERVAL_MS;
    const coverUrl = await findBoxCover({ ...game, releaseDate: game.releaseDate?.toISOString() ?? null });
    summary.checked += 1;
    if (coverUrl) {
      // updatedAt says how old RAWG's details are, and those haven't changed.
      await prisma.mediaItem.updateMany({ where: { id: game.id }, data: { coverUrl, updatedAt: game.updatedAt } });
      summary.updated += 1;
    }
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, nextRequestAt - Date.now())));
  }
  return summary;
}

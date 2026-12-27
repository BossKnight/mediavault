import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { byNumber, seasonSelect, toShowSeason } from "@/lib/season-edits";
import { getCurrentUserId } from "@/lib/session";
import { isShowOnTmdb, updateShowEpisodes } from "@/lib/show-episodes";
import type { ShowSeason } from "@/types/media";

async function readSeasons(mediaItemId: string, entryId: string): Promise<ShowSeason[]> {
  const seasons = await prisma.season.findMany({ where: { mediaItemId }, select: seasonSelect(entryId) });
  return seasons.map(toShowSeason).sort(byNumber);
}

/**
 * The seasons of one of the user's TV shows, without their episodes. A show nobody has
 * opened before is looked up first, so a new one doesn't wait for the daily update.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const entry = await prisma.userMediaProgress.findUnique({
    where: { id, userId },
    select: { mediaItem: { select: { id: true, externalId: true, source: true, mediaType: true } } },
  });
  if (!entry) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { mediaItem } = entry;
  let seasons = await readSeasons(mediaItem.id, id);
  if (seasons.length === 0 && isShowOnTmdb(mediaItem)) {
    try {
      await updateShowEpisodes(mediaItem);
    } catch (error) {
      // The page shows the plot instead, and the daily update tries again.
      console.warn(`Couldn't look up the episodes of TMDB show ${mediaItem.externalId}`, error);
    }
    seasons = await readSeasons(mediaItem.id, id);
  }
  return NextResponse.json({ seasons });
}

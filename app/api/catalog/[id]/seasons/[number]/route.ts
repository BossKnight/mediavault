import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/session";
import type { SeasonEpisode } from "@/types/media";

const seasonNumberSchema = z.coerce.number().int().min(0).max(100_000);

/** The episodes in one season of one of the user's TV shows. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; number: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, number } = await params;
  const seasonNumber = seasonNumberSchema.safeParse(number);
  if (!seasonNumber.success) {
    return NextResponse.json({ error: "That isn't a season number." }, { status: 400 });
  }

  const season = await prisma.season.findFirst({
    where: { number: seasonNumber.data, mediaItem: { progress: { some: { id, userId } } } },
    select: {
      episodes: {
        select: { number: true, name: true, overview: true, airDate: true, runtimeMinutes: true },
        orderBy: { number: "asc" },
      },
    },
  });
  if (!season) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const episodes: SeasonEpisode[] = season.episodes.map((episode) => ({
    ...episode,
    airDate: episode.airDate?.toISOString() ?? null,
  }));
  return NextResponse.json({ episodes });
}

import { NextResponse } from "next/server";
import { readEdit, readPartRequest } from "@/lib/part-edit-request";
import { prisma } from "@/lib/prisma";
import { byNumber, episodeSelect, isBlankEdit, seasonSelect, toSeasonEpisode, toShowSeason } from "@/lib/season-edits";
import { seasonEditSchema } from "@/lib/season-edits-schema";

const BLANK_EDIT = {
  rating: null,
  numberOverride: null,
  nameOverride: null,
  overviewOverride: null,
  airDateOverride: null,
  coverUrlOverride: null,
};

type RouteParams = { params: Promise<{ id: string; seasonId: string }> };

/** The episodes in one season of one of the user's TV shows. */
export async function GET(_request: Request, { params }: RouteParams) {
  const { id, seasonId } = await params;
  const { value: asked, refusal } = await readPartRequest(id, seasonId);
  if (refusal) return refusal;

  const season = await prisma.season.findFirst({
    where: { tmdbId: asked.partId, mediaItem: { progress: { some: { id, userId: asked.userId } } } },
    select: { episodes: { select: episodeSelect(id) } },
  });
  if (!season) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ episodes: season.episodes.map(toSeasonEpisode).sort(byNumber) });
}

/** Replaces the user's rating of a season and corrections to it. Whatever is left out follows TMDB again. */
export async function PUT(request: Request, { params }: RouteParams) {
  const { id, seasonId } = await params;
  const { value: asked, refusal } = await readPartRequest(id, seasonId);
  if (refusal) return refusal;
  const { value: sent, refusal: invalid } = await readEdit(request, seasonEditSchema);
  if (invalid) return invalid;

  const where = { tmdbId: asked.partId, mediaItem: { progress: { some: { id, userId: asked.userId } } } };
  if (!(await prisma.season.findFirst({ where, select: { tmdbId: true } }))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const key = { progressId: id, seasonId: asked.partId };
  const edit = { ...BLANK_EDIT, ...sent };
  if (isBlankEdit(edit)) await prisma.seasonEdit.deleteMany({ where: key });
  else await prisma.seasonEdit.upsert({ where: { progressId_seasonId: key }, create: { ...key, ...edit }, update: edit });

  const saved = await prisma.season.findUniqueOrThrow({ where: { tmdbId: asked.partId }, select: seasonSelect(id) });
  return NextResponse.json({ season: toShowSeason(saved) });
}

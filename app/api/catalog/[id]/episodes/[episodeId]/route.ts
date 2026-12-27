import { NextResponse } from "next/server";
import { readEdit, readPartRequest } from "@/lib/part-edit-request";
import { prisma } from "@/lib/prisma";
import { episodeSelect, isBlankEdit, toSeasonEpisode } from "@/lib/season-edits";
import { episodeEditSchema } from "@/lib/season-edits-schema";

const BLANK_EDIT = {
  rating: null,
  numberOverride: null,
  nameOverride: null,
  overviewOverride: null,
  airDateOverride: null,
  runtimeOverride: null,
  originalTitle: null,
  englishTitle: null,
};

type RouteParams = { params: Promise<{ id: string; episodeId: string }> };

/** Replaces the user's rating of an episode and corrections to it. Whatever is left out follows TMDB again. */
export async function PUT(request: Request, { params }: RouteParams) {
  const { id, episodeId } = await params;
  const { value: asked, refusal } = await readPartRequest(id, episodeId);
  if (refusal) return refusal;
  const { value: sent, refusal: invalid } = await readEdit(request, episodeEditSchema);
  if (invalid) return invalid;

  const where = { tmdbId: asked.partId, season: { mediaItem: { progress: { some: { id, userId: asked.userId } } } } };
  if (!(await prisma.episode.findFirst({ where, select: { tmdbId: true } }))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const key = { progressId: id, episodeId: asked.partId };
  const edit = { ...BLANK_EDIT, ...sent };
  if (isBlankEdit(edit)) await prisma.episodeEdit.deleteMany({ where: key });
  else await prisma.episodeEdit.upsert({ where: { progressId_episodeId: key }, create: { ...key, ...edit }, update: edit });

  const saved = await prisma.episode.findUniqueOrThrow({ where: { tmdbId: asked.partId }, select: episodeSelect(id) });
  return NextResponse.json({ episode: toSeasonEpisode(saved) });
}

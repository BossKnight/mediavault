import { comparableTitle } from "@/lib/comparable-title";
import type { TitleSeries } from "@/lib/movie-series";
import { prisma } from "@/lib/prisma";

export interface FilmedShow {
  externalId: string;
  title: string;
  genres: string[];
  seriesName: string | null;
  // The cast in billing order. IMDb gives people playing no character the role "Self".
  credits: { name: string; role: string | null }[];
}

const SHOW_GENRES = ["Comedy", "Documentary", "TV Movie"];
// Someone seen only in archive footage is who the film is about, not a comic performing in it.
const PLAYS_SELF = /^self\b(?!.*archive)/i;
// Stunt videos and hosted films are credited like stand-up: "The Steve-O Video", "Bam Margera Presents".
const OTHER_SHOW = /\b(?:presents|videos?)\b/i;

/** The comic of a stand-up show, or null for any other film. */
export function standUpComic({ title, genres, credits }: FilmedShow): string | null {
  const [lead] = credits;
  if (!lead || !PLAYS_SELF.test(lead.role ?? "") || OTHER_SHOW.test(title)) return null;
  if (!genres.includes("Comedy") || genres.some((genre) => !SHOW_GENRES.includes(genre))) return null;

  const namesComic = ` ${comparableTitle(title)} `.includes(` ${comparableTitle(lead.name)} `);
  return namesComic || credits.length === 1 ? lead.name : null;
}

/** Groups a comic's shows under their name. Shows of one collection stay together. */
function comicGroup(show: FilmedShow, comic: string): TitleSeries {
  return {
    name: comic,
    filedUnder: comic,
    followsMainFilms: false,
    // A show outside a collection is a version of its own, so it sorts by date among the collections.
    version: show.seriesName ? show.seriesName.toLowerCase() : `film ${show.externalId}`,
  };
}

/** How to sort each stand-up show on the user's lists, by the show's media item id. */
export async function loadStandUpGroups(userId: string): Promise<Map<string, TitleSeries>> {
  const shows = await prisma.mediaItem.findMany({
    where: {
      mediaType: "MOVIE",
      genres: { has: "Comedy" },
      progress: { some: { userId } },
      credits: { some: { kind: "CAST", role: { startsWith: "Self" } } },
    },
    select: {
      id: true,
      externalId: true,
      title: true,
      genres: true,
      seriesName: true,
      credits: { where: { kind: "CAST" }, orderBy: { position: "asc" }, select: { name: true, role: true } },
    },
  });
  return new Map(
    shows.flatMap((show) => {
      const comic = standUpComic(show);
      return comic ? [[show.id, comicGroup(show, comic)] as const] : [];
    }),
  );
}

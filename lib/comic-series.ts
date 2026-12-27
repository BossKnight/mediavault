import { comparableTitle } from "@/lib/comparable-title";
import { readIssueOrder } from "@/lib/issue-number";
import type { TitleSeries } from "@/lib/movie-series";
import { prisma } from "@/lib/prisma";

export interface ComicSeries {
  name: string;
  // Tells apart runs that share a name.
  startYear: number | null;
  issueOrder: number | null;
}

interface ComicItem {
  title: string;
  creator: string | null;
  comic: { seriesName: string; seriesStartYear: number | null; issueOrder?: number | null } | null;
}

const GOOSEBUMPS_GRAPHIC_NOVELS = "Goosebumps Graphic Novels";
const GOOSEBUMPS_NUMBER = /\bgoosebumps graphic novels?(?:,?\s*(?:#|no\.?|book|volume|vol\.?))?\s*(\d+)/i;
// "The Amazing Spider-Man (2018)"
const NAME_WITH_YEAR = /^(.+?)\s*\(((?:19|20)\d{2})\)$/;

/** Open Library saves each of these as a series of its own, and the first without its number. */
function goosebumpsNumber({ title, creator }: ComicItem): number | null {
  const number = title.match(GOOSEBUMPS_NUMBER)?.[1];
  if (number) return Number(number);
  const isFirst = /\bstine\b/i.test(creator ?? "") && comparableTitle(title) === "haunted mask";
  return isFirst ? 1 : null;
}

/** A comic's series, with the one the user typed winning. Null when it isn't in one. */
export function readComicSeries(item: ComicItem, seriesOverride: string | null = null): ComicSeries | null {
  const issueOrder = item.comic?.issueOrder ?? null;
  if (seriesOverride === "") return null;
  if (seriesOverride) {
    const [, name = seriesOverride, year] = seriesOverride.match(NAME_WITH_YEAR) ?? [];
    return { name, startYear: year ? Number(year) : null, issueOrder: issueOrder ?? goosebumpsNumber(item) };
  }
  const number = goosebumpsNumber(item);
  if (number !== null) return { name: GOOSEBUMPS_GRAPHIC_NOVELS, startYear: null, issueOrder: number };
  if (!item.comic) return null;
  return { name: item.comic.seriesName, startYear: item.comic.seriesStartYear, issueOrder };
}

interface ListedComic {
  id: string;
  series: ComicSeries | null;
  seriesGroup?: string | null;
}

/** A series as the user would type it to mean this run and no other. */
export function describeComicSeries({ name, startYear }: ComicSeries): string {
  return startYear ? `${name} (${startYear})` : name;
}

/**
 * The series each comic is listed under, by id. Names that differ only in case
 * or punctuation are one series, and the start year is added only where the
 * list holds several runs of a name.
 */
function groupRuns(comics: ListedComic[]): Map<string, TitleSeries> {
  const runsByName = new Map<string, { name: string; years: Set<number> }>();
  const keyOf = ({ name }: ComicSeries) => comparableTitle(name) || name;
  for (const { series } of comics) {
    if (!series) continue;
    const runs = runsByName.get(keyOf(series)) ?? { name: series.name, years: new Set() };
    if (series.startYear) runs.years.add(series.startYear);
    runsByName.set(keyOf(series), runs);
  }

  return new Map(
    comics.flatMap(({ id, series }) => {
      const runs = series && runsByName.get(keyOf(series));
      if (!runs) return [];
      const name = runs.years.size > 1 ? describeComicSeries({ ...series, name: runs.name }) : runs.name;
      return [[id, { name, filedUnder: name, order: series.issueOrder ?? undefined, followsMainFilms: false }]];
    }),
  );
}

/**
 * The same, with the series the user gave a group name listed together under it,
 * one series after another. A group named like a series takes that series in.
 */
export function groupComicSeries(comics: ListedComic[]): Map<string, TitleSeries> {
  const seriesById = groupRuns(comics);
  const groupNames = new Map<string, string>();
  for (const { id, seriesGroup } of comics) {
    if (!seriesGroup) continue;
    const key = comparableTitle(seriesGroup) || seriesGroup;
    const name = groupNames.get(key) ?? seriesGroup;
    groupNames.set(key, name);
    const own = seriesById.get(id);
    seriesById.set(id, { name, filedUnder: name, version: own?.name, order: own?.order, followsMainFilms: false });
  }
  return seriesById;
}

/** The series of every comic on the user's lists, and of every manga in a series group, by entry id. */
export async function loadComicSeries(userId: string): Promise<Map<string, TitleSeries>> {
  const rows = await prisma.userMediaProgress.findMany({
    where: {
      userId,
      OR: [
        { mediaItem: { mediaType: "COMIC" } },
        { mediaItem: { mediaType: "MANGA" }, seriesGroup: { not: null } },
      ],
    },
    select: {
      id: true,
      seriesOverride: true,
      issueNumberOverride: true,
      seriesGroup: true,
      mediaItem: {
        select: {
          title: true,
          creator: true,
          comic: { select: { seriesName: true, seriesStartYear: true, issueOrder: true } },
        },
      },
    },
    orderBy: { id: "asc" },
  });
  return groupComicSeries(
    rows.map(({ id, seriesOverride, issueNumberOverride, seriesGroup, mediaItem }) => {
      const series = readComicSeries(mediaItem, seriesOverride);
      const issueOrder = issueNumberOverride ? readIssueOrder(issueNumberOverride) : series?.issueOrder;
      return { id, series: series && { ...series, issueOrder: issueOrder ?? null }, seriesGroup };
    }),
  );
}

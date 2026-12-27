import { Prisma } from "@prisma/client";
import { buildCredits, parsePrincipal, type Principal } from "@/lib/imdb/credits";
import { readDatasetRows } from "@/lib/imdb/dataset";
import { refreshMediaItem } from "@/lib/media-metadata";
import { prisma } from "@/lib/prisma";

// Enough for a big import to catch up in a day or two without crowding out
// the download time of the credits files.
const MAX_TITLE_LOOKUPS = 500;
const MAX_FAILURES_IN_A_ROW = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const NEW_TITLE_DAYS = 7;
const SUNDAY = 0;

type LinkedTitle = { id: string; imdbId: string };

export interface ImdbUpdateSummary {
  linked: number;
  rated: number;
  // null when the credits files weren't due.
  credited: number | null;
}

/**
 * The daily IMDb update: finds missing IMDb ids and movie series, then updates the rating of
 * every movie and TV show someone owns or wants, and their credits when due.
 */
export async function updateImdbData(now = new Date()): Promise<ImdbUpdateSummary> {
  const linked = await linkTitles();
  const titles = await findLinkedTitles();
  if (titles.length === 0) return { linked, rated: 0, credited: null };

  const rated = await updateRatings(titles);
  const credited = (await areCreditsDue(now)) ? await updateCredits(titles) : null;
  return { linked, rated, credited };
}

/** Asks TMDB about titles saved without an IMDb id, and movies whose series was never looked up. */
async function linkTitles(): Promise<number> {
  const unlinked = await prisma.mediaItem.findMany({
    where: {
      source: "TMDB",
      progress: { some: {} },
      OR: [{ imdbId: null }, { mediaType: "MOVIE", seriesName: null }],
    },
    // A refresh moves a title to the back, so one with no IMDb id can't
    // hold up the rest.
    orderBy: { updatedAt: "asc" },
    take: MAX_TITLE_LOOKUPS,
  });

  let linked = 0;
  let failuresInARow = 0;
  for (const item of unlinked) {
    // TMDB is down or not configured. Titles already linked still get today's ratings, and the next run tries again.
    if (failuresInARow === MAX_FAILURES_IN_A_ROW) break;
    try {
      const refreshed = await refreshMediaItem(item);
      if (!item.imdbId && refreshed?.imdbId) linked += 1;
      failuresInARow = 0;
    } catch (error) {
      // One title TMDB can't answer for stays first in line, so stopping here would hold up the rest every day.
      console.warn(`Couldn't look up TMDB title ${item.externalId}`, error);
      failuresInARow += 1;
    }
  }
  return linked;
}

async function findLinkedTitles(): Promise<LinkedTitle[]> {
  const titles = await prisma.mediaItem.findMany({
    where: { imdbId: { not: null }, progress: { some: {} } },
    select: { id: true, imdbId: true },
  });
  return titles.filter((title): title is LinkedTitle => title.imdbId !== null);
}

async function updateRatings(titles: LinkedTitle[]): Promise<number> {
  const rows: Prisma.Sql[] = [];
  await readDatasetRows("title.ratings", imdbIdsOf(titles), ([imdbId, rating, votes]) => {
    rows.push(Prisma.sql`(${imdbId}, ${Number(rating)}::float8, ${Number(votes)}::int)`);
  });
  if (rows.length === 0) return 0;

  // Raw SQL: one statement for every title, and it leaves updatedAt alone,
  // which decides when a title's TMDB details are stale.
  return prisma.$executeRaw`
    UPDATE "MediaItem" item
    SET "imdbRating" = fresh.rating, "imdbVotes" = fresh.votes
    FROM (VALUES ${Prisma.join(rows)}) AS fresh ("imdbId", rating, votes)
    WHERE item."imdbId" = fresh."imdbId"`;
}

/**
 * The credits files are over 1 GB and change little, so they're read weekly,
 * and on other days only while a recently added title has no credits,
 * or the first time after people started being kept.
 */
async function areCreditsDue(now: Date): Promise<boolean> {
  if (now.getUTCDay() === SUNDAY) return true;
  if (await arePeopleUnknown()) return true;
  const waiting = await prisma.mediaItem.findFirst({
    where: {
      imdbId: { not: null },
      credits: { none: {} },
      progress: { some: { createdAt: { gte: new Date(now.getTime() - NEW_TITLE_DAYS * DAY_MS) } } },
    },
    select: { id: true },
  });
  return waiting !== null;
}

/** Whether credits are stored, but nobody in them is known by IMDb id. */
async function arePeopleUnknown(): Promise<boolean> {
  if (await prisma.person.findFirst({ select: { imdbId: true } })) return false;
  const credit = await prisma.credit.findFirst({ where: { mediaItem: { imdbId: { not: null } } }, select: { id: true } });
  return credit !== null;
}

async function updateCredits(titles: LinkedTitle[]): Promise<number> {
  const principalsByTitle = new Map<string, Principal[]>();
  await readDatasetRows("title.principals", imdbIdsOf(titles), (columns) => {
    const principal = parsePrincipal(columns);
    if (!principal) return;
    const principals = principalsByTitle.get(principal.imdbId) ?? [];
    principalsByTitle.set(principal.imdbId, [...principals, principal]);
  });

  const personIds = new Set([...principalsByTitle.values()].flat().map(({ personId }) => personId));
  const namesById = new Map<string, string>();
  await readDatasetRows("name.basics", personIds, ([personId, name]) => {
    if (personId && name) namesById.set(personId, name);
  });

  const credits = titles.flatMap(({ id, imdbId }) =>
    buildCredits(principalsByTitle.get(imdbId) ?? [], namesById).map((credit) => ({ mediaItemId: id, ...credit })),
  );
  // Only titles IMDb has credits for are replaced: a gap in its files
  // shouldn't blank what's stored.
  const creditedIds = [...new Set(credits.map(({ mediaItemId }) => mediaItemId))];
  const people = [...new Set(credits.map(({ personId }) => personId))].map((imdbId) => ({ imdbId }));
  await prisma.$transaction([
    prisma.person.createMany({ data: people, skipDuplicates: true }),
    prisma.credit.deleteMany({ where: { mediaItemId: { in: creditedIds } } }),
    prisma.credit.createMany({ data: credits }),
  ]);
  return creditedIds.length;
}

function imdbIdsOf(titles: LinkedTitle[]): Set<string> {
  return new Set(titles.map(({ imdbId }) => imdbId));
}

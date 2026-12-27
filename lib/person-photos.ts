import { findPersonPhoto } from "@/lib/external-apis/tmdb";
import { prisma } from "@/lib/prisma";
import { askTmdbInBatches } from "@/lib/tmdb-batches";

const DAY_MS = 24 * 60 * 60 * 1000;
const RETRY_AFTER_DAYS = 30;
// TMDB's terms allow keeping its data for six months at most.
const RECHECK_AFTER_DAYS = 150;
// Leaves a scheduled run, which gets five minutes, time to finish.
const TIME_LIMIT_MS = 4 * 60 * 1000;

export interface PersonPhotosSummary {
  checked: number;
  found: number;
}

/** The people never asked about first, then whoever has waited longest. */
function findDuePeople(now: Date) {
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);
  return prisma.person.findMany({
    where: {
      credits: { some: {} },
      OR: [
        { checkedAt: null },
        { photoPath: null, checkedAt: { lt: daysAgo(RETRY_AFTER_DAYS) } },
        { checkedAt: { lt: daysAgo(RECHECK_AFTER_DAYS) } },
      ],
    },
    select: { imdbId: true },
    orderBy: { checkedAt: { sort: "asc", nulls: "first" } },
  });
}

/** Returns whether the person has a photo. */
async function updatePhoto(imdbId: string, now: Date): Promise<boolean> {
  const photoPath = await findPersonPhoto(imdbId);
  await prisma.person.update({ where: { imdbId }, data: { photoPath, checkedAt: now } });
  return photoPath !== null;
}

/** Looks for the photos of people in movie and TV credits. The next run carries on where this one stops. */
export async function updatePersonPhotos(now = new Date()): Promise<PersonPhotosSummary> {
  const people = await findDuePeople(now);
  const answers = await askTmdbInBatches(people, ({ imdbId }) => updatePhoto(imdbId, now), Date.now() + TIME_LIMIT_MS);
  return { checked: answers.length, found: answers.filter(Boolean).length };
}

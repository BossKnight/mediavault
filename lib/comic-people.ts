import type { MediaItem } from "@prisma/client";
import { lookupMediaDetails } from "@/lib/external-apis";
import { VerseDbLimitError } from "@/lib/external-apis/versedb";
import { withCollectedPeople } from "@/lib/external-apis/versedb-collected";
import { creditRows } from "@/lib/media-metadata";
import { prisma } from "@/lib/prisma";

// Leaves most of a scheduled run to the other details. A title cut off is read from
// the cache the next day, so even the largest collection gets finished.
const TIME_LIMIT_MS = 45 * 1000;

async function fillPeople(item: MediaItem): Promise<void> {
  const found = await lookupMediaDetails(item);
  // A title VerseDB no longer has isn't worth asking about every day.
  const title = found && (await withCollectedPeople(found));
  // The imprint is saved even when it's empty, because null marks a comic nobody has asked about.
  const { characters = [], storyTitle, imprint = "" } = title?.publication ?? {};
  const credits = title ? creditRows(title) : [];
  await prisma.$transaction([
    prisma.comicDetail.update({
      where: { mediaItemId: item.id },
      data: { imprint, ...(storyTitle && { storyTitle }), ...(characters.length > 0 && { characters }) },
    }),
    ...(credits.length > 0
      ? [
          prisma.credit.deleteMany({ where: { mediaItemId: item.id } }),
          prisma.credit.createMany({ data: credits.map((credit) => ({ ...credit, mediaItemId: item.id })) }),
        ]
      : []),
  ]);
}

/** Finds the characters, story titles and missing creators of the comics and manga nobody has asked about yet. Returns how many it read. */
export async function fillComicPeople(): Promise<number> {
  const items = await prisma.mediaItem.findMany({
    where: { source: "VERSEDB", mediaType: { in: ["COMIC", "MANGA"] }, progress: { some: {} }, comic: { imprint: null } },
    orderBy: { createdAt: "desc" },
  });
  const stopAt = Date.now() + TIME_LIMIT_MS;
  let filled = 0;
  for (const item of items) {
    if (Date.now() >= stopAt) break;
    try {
      await fillPeople(item);
      filled += 1;
    } catch (error) {
      console.warn(`Couldn't read the people of VerseDB ${item.externalId}`, error);
      if (error instanceof VerseDbLimitError) break;
    }
  }
  return filled;
}

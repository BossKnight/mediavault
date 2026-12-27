import type { MediaType as DbMediaType } from "@prisma/client";
import { catalogEntryInclude, toCatalogEntry } from "@/lib/catalog";
import { describeCopy } from "@/lib/describe-copy";
import { isIsbn, isbnForms, toIsbn13 } from "@/lib/isbn";
import { prisma } from "@/lib/prisma";
import { getDisplayTitle, type MediaType, type UnifiedSearchResult } from "@/types/media";
import type { OwnedTitle } from "@/types/scan";

/** The user's copies carrying a barcode, as "Alien (Blu-Ray)". A box set's barcode can be on several. */
export async function copiesWithBarcode(userId: string, barcode: string): Promise<string[]> {
  const copies = await prisma.copy.findMany({
    where: { barcode: { in: isIsbn(barcode) ? isbnForms(barcode) : [barcode] }, progress: { userId, ownership: "OWNED" } },
    include: { progress: { select: { titleOverride: true, mediaItem: { select: { title: true } } } } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return [...new Set(copies.map((copy) => `${getDisplayTitle(copy.progress)} (${describeCopy(copy)})`))];
}

/** The user's books, other than the entry `entryId`, that show this ISBN on a copy. */
export async function otherBooksWithIsbn(userId: string, entryId: string, isbn: string): Promise<string[]> {
  const forms = isbnForms(isbn);
  const rows = await prisma.userMediaProgress.findMany({
    where: {
      userId,
      ownership: "OWNED",
      id: { not: entryId },
      mediaItem: { mediaType: "BOOK" },
      OR: [{ copies: { some: { barcode: { in: forms } } } }, { mediaItem: { isbn: { in: forms } } }],
    },
    include: catalogEntryInclude,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  const isbn13 = toIsbn13(isbn);
  // A title's own ISBN may not be the one its copies show.
  return rows
    .map(toCatalogEntry)
    .filter(({ copies }) => copies.length === 0 || copies.some((copy) => copy.isbn && toIsbn13(copy.isbn) === isbn13))
    .map(getDisplayTitle);
}

/** Which of these titles are in the user's vault, whatever copy of them it is. */
export async function findOwnedTitles(
  userId: string,
  titles: Pick<UnifiedSearchResult, "externalId" | "mediaType">[],
): Promise<(OwnedTitle & { mediaType: MediaType })[]> {
  if (titles.length === 0) return [];
  const mediaTypes = [...new Set(titles.map(({ mediaType }) => mediaType as DbMediaType))];
  const externalIds = [...new Set(titles.map(({ externalId }) => externalId))];
  const rows = await prisma.userMediaProgress.findMany({
    where: { userId, ownership: "OWNED", mediaItem: { mediaType: { in: mediaTypes }, externalId: { in: externalIds } } },
    include: catalogEntryInclude,
  });
  return rows.map(toCatalogEntry).map(({ mediaItem, copies }) => ({
    source: mediaItem.source,
    externalId: mediaItem.externalId,
    mediaType: mediaItem.mediaType,
    copies: copies.map(describeCopy),
  }));
}

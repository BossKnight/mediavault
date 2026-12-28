import type { Prisma } from "@prisma/client";
import { authorsMatching } from "@/lib/book-author";
import { correctedAuthors, correctedCreator } from "@/lib/book-details";
import { matchesName } from "@/lib/name-search";
import { prisma } from "@/lib/prisma";
import { MEDIA_TYPES, type MediaType, type OwnershipStatus, type SectionMatches } from "@/types/media";

interface FoundEntry {
  id: string;
  mediaType: MediaType;
}

/**
 * The entries a search finds, by any name of the title's or a book's authors. The provider's
 * title still finds one that was renamed. The database can't ignore accents and punctuation,
 * so names are compared here.
 */
export async function findByName(where: Prisma.UserMediaProgressWhereInput, search: string): Promise<FoundEntry[]> {
  // Names only: covers and plots would use up far more of the database's monthly transfer.
  const entries = await prisma.userMediaProgress.findMany({
    where,
    select: {
      id: true,
      titleOverride: true,
      englishTitle: true,
      originalTitleOverride: true,
      authorsOverride: true,
      mediaItem: { select: { mediaType: true, title: true, originalTitle: true, creator: true, authors: true } },
    },
  });
  return entries.flatMap((entry) => {
    const { mediaItem, titleOverride, englishTitle, originalTitleOverride } = entry;
    const titles = [titleOverride, englishTitle, originalTitleOverride, mediaItem.title, mediaItem.originalTitle];
    const isFound =
      titles.some((title) => title && matchesName(title, search)) ||
      (mediaItem.mediaType === "BOOK" &&
        authorsMatching([correctedCreator(entry) ?? "", ...correctedAuthors(entry)], search).length > 0);
    return isFound ? [{ id: entry.id, mediaType: mediaItem.mediaType }] : [];
  });
}

interface OtherSectionsSearch {
  ownership: OwnershipStatus;
  // The section already searched, which is left out.
  mediaType: MediaType;
  q: string;
}

/** How many titles a search finds in each of a list's other sections, leaving out those with none. */
export async function countOtherSections(
  userId: string,
  { ownership, mediaType, q }: OtherSectionsSearch,
): Promise<SectionMatches[]> {
  // The list's own search does the matching, so opening a section shows exactly the number promised.
  const found = await findByName({ userId, ownership, mediaItem: { mediaType: { not: mediaType } } }, q);

  // In the order of the section tabs, so the buttons match what's above them.
  return MEDIA_TYPES.flatMap((type) => {
    const count = found.filter((entry) => entry.mediaType === type).length;
    return count > 0 ? [{ mediaType: type, count }] : [];
  });
}

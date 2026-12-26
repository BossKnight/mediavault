import type { MediaItem } from "@prisma/client";
import { bestCoverUrl } from "@/lib/covers";
import { prisma } from "@/lib/prisma";
import { isLikelySameBook } from "@/lib/same-book";
import type { UnifiedSearchResult } from "@/types/media";

function toResult(entryId: string, book: MediaItem): UnifiedSearchResult {
  return {
    source: book.source,
    externalId: book.externalId,
    mediaType: "BOOK",
    title: book.title,
    releaseDate: book.releaseDate?.toISOString() ?? null,
    coverUrl: bestCoverUrl(book.coverUrl),
    overview: null,
    genres: book.genres,
    creator: book.creator,
    isbn: null,
    ownedEntryId: entryId,
  };
}

/**
 * Books in the vault that stand for every printing, since a title search finds
 * no ISBN. Once each copy has one, a new ISBN is another printing.
 */
async function loadBooksAddedByTitle(userId: string): Promise<UnifiedSearchResult[]> {
  const entries = await prisma.userMediaProgress.findMany({
    where: {
      userId,
      ownership: "OWNED",
      mediaItem: { mediaType: "BOOK", source: "OPENLIBRARY", isbn: null },
      OR: [{ copies: { none: {} } }, { copies: { some: { barcode: null } } }],
    },
    include: { mediaItem: true },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return entries.map(({ id, mediaItem }) => toResult(id, mediaItem));
}

/**
 * Lists of scanned results, with any book the user already added by title put
 * first in each. A scan finds one printing, which is stored as another title,
 * so without this the book would be added twice.
 */
export async function withBooksAddedByTitle<Results extends UnifiedSearchResult[] | null>(
  userId: string,
  lists: Results[],
): Promise<(Results | UnifiedSearchResult[])[]> {
  const isBook = ({ mediaType }: UnifiedSearchResult) => mediaType === "BOOK";
  if (!lists.some((results) => results?.some(isBook))) return lists;
  const owned = await loadBooksAddedByTitle(userId);
  return lists.map((results) => {
    const books = results?.filter(isBook) ?? [];
    const matches = owned.filter((title) => books.some((book) => isLikelySameBook(title, book)));
    return results && matches.length > 0 ? [...matches, ...results] : results;
  });
}

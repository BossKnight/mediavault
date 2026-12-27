import { comparableTitle } from "@/lib/comparable-title";
import { catalogEntryInclude, toCatalogEntry } from "@/lib/catalog";
import { describeCopy } from "@/lib/describe-copy";
import { prisma } from "@/lib/prisma";
import { readAuthor } from "@/lib/book-author";
import { isLikelySameBook } from "@/lib/same-book";
import type { CatalogEntry, MediaType, UnifiedSearchResult } from "@/types/media";

/** What is known of a title to look for in the user's lists. A product name gives no id. */
export type WantedTitle = Pick<UnifiedSearchResult, "mediaType" | "title" | "releaseDate" | "creator"> &
  Partial<Pick<UnifiedSearchResult, "source" | "externalId">>;

/**
 * How surely an entry is the title looked for: by the provider's id, by the same title and
 * year, or as a book that is likely the same one under a longer or shorter title.
 */
export type Closeness = "id" | "title" | "similar";

export interface SavedMatch {
  entry: CatalogEntry;
  closeness: Closeness;
}

const savedSelect = {
  id: true,
  titleOverride: true,
  releaseDateOverride: true,
  mediaItem: {
    select: { source: true, externalId: true, mediaType: true, title: true, releaseDate: true, creator: true },
  },
} as const;

type SavedRow = Awaited<ReturnType<typeof loadRows>>[number];

const loadRows = (userId: string, mediaTypes: MediaType[]) =>
  prisma.userMediaProgress.findMany({
    where: { userId, mediaItem: { mediaType: { in: mediaTypes } } },
    select: savedSelect,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });

// A book's or a manga's date is its edition's, which says nothing about the title.
const hasOwnYear = (mediaType: MediaType) => mediaType !== "BOOK" && mediaType !== "MANGA";

/** Tells remakes apart. Regions release a year apart, and catalogs pick different ones. */
function fitsYear(row: SavedRow, wanted: WantedTitle): boolean {
  const saved = row.releaseDateOverride ?? row.mediaItem.releaseDate;
  if (!hasOwnYear(wanted.mediaType) || !saved || !wanted.releaseDate) return true;
  return Math.abs(saved.getUTCFullYear() - Number(wanted.releaseDate.slice(0, 4))) <= 1;
}

function fitsAuthor({ mediaItem }: SavedRow, wanted: WantedTitle): boolean {
  if (wanted.mediaType !== "BOOK") return true;
  const [saved, searched] = [mediaItem.creator, wanted.creator].map((creator) => readAuthor(creator)?.name);
  return !saved || !searched || comparableTitle(saved) === comparableTitle(searched);
}

function closenessOf(row: SavedRow, wanted: WantedTitle): Closeness | null {
  const { mediaItem, titleOverride } = row;
  if (mediaItem.mediaType !== wanted.mediaType) return null;
  if (mediaItem.source === wanted.source && mediaItem.externalId === wanted.externalId) return "id";
  const title = comparableTitle(wanted.title);
  const isSameTitle = [titleOverride, mediaItem.title].some((name) => name && comparableTitle(name) === title);
  if (title && isSameTitle && fitsYear(row, wanted) && fitsAuthor(row, wanted)) return "title";
  return wanted.mediaType === "BOOK" && isLikelySameBook(mediaItem, wanted) ? "similar" : null;
}

const BY_CLOSENESS: Record<Closeness, number> = { id: 0, title: 1, similar: 2 };

/**
 * The user's entries, owned or wanted, that each title could be, the surest first. When one
 * has the title's own id, the others are left out.
 */
export async function findSavedMatches(userId: string, titles: WantedTitle[]): Promise<SavedMatch[][]> {
  if (titles.length === 0) return [];
  const rows = await loadRows(userId, [...new Set(titles.map(({ mediaType }) => mediaType))]);
  const found = titles.map((wanted) => {
    const close = rows
      .flatMap((row) => {
        const closeness = closenessOf(row, wanted);
        return closeness ? [{ id: row.id, closeness }] : [];
      })
      .sort((a, b) => BY_CLOSENESS[a.closeness] - BY_CLOSENESS[b.closeness]);
    return close[0]?.closeness === "id" ? close.slice(0, 1) : close;
  });

  const ids = [...new Set(found.flat().map(({ id }) => id))];
  if (ids.length === 0) return titles.map(() => []);
  const entries = await prisma.userMediaProgress.findMany({ where: { id: { in: ids } }, include: catalogEntryInclude });
  const entriesById = new Map(entries.map((entry) => [entry.id, toCatalogEntry(entry)]));
  return found.map((matches) =>
    matches.flatMap(({ id, closeness }) => {
      const entry = entriesById.get(id);
      return entry ? [{ entry, closeness }] : [];
    }),
  );
}

/** Search results, each saying what the user already has of it. */
export async function withSavedTitles(userId: string, results: UnifiedSearchResult[]): Promise<UnifiedSearchResult[]> {
  const matches = await findSavedMatches(userId, results);
  return results.map((result, index) => {
    // A longer or shorter title is too loose here: a search for Batman lists many books.
    const close = matches[index]?.filter(({ closeness }) => closeness !== "similar") ?? [];
    const best = close.find(({ entry }) => entry.ownership === "OWNED") ?? close[0];
    if (!best) return result;
    const { ownership, copies } = best.entry;
    return { ...result, saved: { ownership, copies: copies.map(describeCopy), isByTitle: best.closeness !== "id" } };
  });
}

import { type MediaItem, Prisma } from "@prisma/client";
import { mediaItemInclude, type MediaItemWithComic } from "@/lib/catalog";
import { isBoxCover } from "@/lib/covers";
import { toPlot } from "@/lib/plot";
import { prisma } from "@/lib/prisma";
import { publicationData } from "@/lib/publication";
import { screenData } from "@/lib/screen-details";
import { lookupMediaDetails } from "@/lib/external-apis";
import { withCollectedPeople } from "@/lib/external-apis/versedb-collected";
import { readIssueOrder } from "@/lib/issue-number";
import { hasPublisher, type ComicInfo, type MetadataSource, type UnifiedSearchResult } from "@/types/media";

/** A title's details are refreshed from its provider when added after this long. */
const METADATA_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export const PROVIDER_NAMES: Record<Exclude<MetadataSource, "MANUAL">, string> = {
  TMDB: "TMDB",
  RAWG: "RAWG",
  IGDB: "IGDB",
  OPENLIBRARY: "Open Library",
  VERSEDB: "VerseDB",
};

export function isMetadataStale(item: Pick<MediaItem, "updatedAt">, now = new Date()): boolean {
  return now.getTime() - item.updatedAt.getTime() > METADATA_MAX_AGE_MS;
}

const comicData = (comic: ComicInfo) => ({ ...comic, issueOrder: readIssueOrder(comic.issueNumber) });

const withPositions = <T>(rows: T[]) => rows.map((row, position) => ({ ...row, position }));

/** One without details still gets a row, so it sorts by its title. */
const comicRow = ({ title, comic, publication }: UnifiedSearchResult) => ({
  ...publicationData(publication),
  ...comicData(
    comic ?? {
      seriesName: title,
      seriesStartYear: null,
      issueNumber: null,
      publisher: publication?.publisher ?? null,
    },
  ),
});

/** What only comics and manga store. */
function comicCreateData(result: UnifiedSearchResult) {
  if (!hasPublisher(result.mediaType)) return {};
  return {
    comic: { create: comicRow(result) },
    keyReasons: { create: withPositions(result.keyReasons ?? []) },
    credits: { create: creditRows(result) },
  };
}

/** A comic or manga's creators, as rows to store. */
export const creditRows = (result: UnifiedSearchResult) =>
  withPositions((result.creators ?? []).map(({ name, role }) => ({ name, role, kind: "CREW" as const })));

/** Like the plain columns, a list the provider sends empty keeps what's stored. */
function comicUpdateData(fresh: UnifiedSearchResult): Prisma.MediaItemUpdateInput {
  if (!hasPublisher(fresh.mediaType)) return {};
  const comic = comicRow(fresh);
  const credits = creditRows(fresh);
  return {
    // An Open Library book knows its publisher and pages, but no series to replace the stored one with.
    comic: { upsert: { create: comic, update: fresh.comic ? comic : publicationData(fresh.publication) } },
    ...(fresh.keyReasons?.length
      ? { keyReasons: { deleteMany: {}, create: withPositions(fresh.keyReasons) } }
      : {}),
    ...(credits.length > 0 ? { credits: { deleteMany: {}, create: credits } } : {}),
  };
}

/** The columns for a new MediaItem built from a provider (or search) result. */
export function metadataCreateData(result: UnifiedSearchResult): Prisma.MediaItemCreateInput {
  return {
    source: result.source,
    externalId: result.externalId,
    mediaType: result.mediaType,
    title: result.title,
    releaseDate: result.releaseDate ? new Date(result.releaseDate) : null,
    coverUrl: result.coverUrl,
    overview: toPlot(result.overview, result.mediaType),
    genres: result.genres,
    creator: result.creator,
    authors: result.authors ?? [],
    subtitle: result.subtitle ?? null,
    publisher: result.publisher ?? null,
    esrbRating: result.esrbRating ?? null,
    metacriticScore: result.metacriticScore ?? null,
    ...(result.metacriticScores?.length && { metacriticScores: result.metacriticScores }),
    isbn: result.isbn ?? null,
    imdbId: result.imdbId ?? null,
    seriesName: result.seriesName ?? null,
    originalReleaseDate: result.originalReleaseDate ? new Date(result.originalReleaseDate) : null,
    ...screenData(result.screen),
    ...comicCreateData(result),
  };
}

/** Stores a new title. One that's already stored, by an earlier or simultaneous request, is kept as it is. */
export async function storeMediaItem(result: UnifiedSearchResult): Promise<MediaItem> {
  const { source, mediaType, externalId } = result;
  const where = { source_mediaType_externalId: { source, mediaType, externalId } };
  try {
    return await prisma.mediaItem.upsert({ where, update: {}, create: metadataCreateData(result) });
  } catch (error) {
    // Prisma looks for the title before creating it, so another request can create it in between.
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    return prisma.mediaItem.findUniqueOrThrow({ where });
  }
}

/** RAWG's art only stands in for a box cover, so it never replaces one IGDB couldn't confirm this time. */
function freshCoverUrl(existing: MediaItem, fresh: UnifiedSearchResult): string | null {
  if (isBoxCover(existing.coverUrl) && !isBoxCover(fresh.coverUrl)) return existing.coverUrl;
  return fresh.coverUrl ?? existing.coverUrl;
}

/**
 * The columns to write when refreshing a stored title. The provider's data
 * wins, but a field it leaves empty keeps what's stored: a details endpoint
 * can lack something the original search result had (a year, a cover), and
 * a refresh shouldn't blank it.
 */
export function metadataUpdateData(existing: MediaItem, fresh: UnifiedSearchResult): Prisma.MediaItemUpdateInput {
  return {
    // Normalizers fall back to "Untitled" when a payload has no title.
    title: fresh.title !== "Untitled" ? fresh.title : existing.title,
    releaseDate: fresh.releaseDate ? new Date(fresh.releaseDate) : existing.releaseDate,
    coverUrl: freshCoverUrl(existing, fresh),
    overview: toPlot(fresh.overview, fresh.mediaType) ?? existing.overview,
    genres: fresh.genres.length > 0 ? fresh.genres : existing.genres,
    creator: fresh.creator ?? existing.creator,
    authors: fresh.authors?.length ? fresh.authors : existing.authors,
    subtitle: fresh.subtitle ?? existing.subtitle,
    publisher: fresh.publisher ?? existing.publisher,
    esrbRating: fresh.esrbRating ?? existing.esrbRating,
    metacriticScore: fresh.metacriticScore ?? existing.metacriticScore,
    ...(fresh.metacriticScores?.length && { metacriticScores: fresh.metacriticScores }),
    isbn: fresh.isbn ?? existing.isbn,
    imdbId: fresh.imdbId ?? existing.imdbId,
    seriesName: fresh.seriesName ?? existing.seriesName,
    originalReleaseDate: fresh.originalReleaseDate ? new Date(fresh.originalReleaseDate) : existing.originalReleaseDate,
    ...screenData(fresh.screen),
    ...comicUpdateData(fresh),
  };
}

/** Without a collection's issues, its people are less complete than what's stored, so those are left out. */
async function withFullPeople(fresh: UnifiedSearchResult): Promise<UnifiedSearchResult> {
  if (fresh.source !== "VERSEDB") return fresh;
  try {
    return await withCollectedPeople(fresh);
  } catch (error) {
    console.warn(`Couldn't read the issues VerseDB ${fresh.externalId} collects`, error);
    return { ...fresh, creators: [], publication: { ...fresh.publication, characters: [] } };
  }
}

/**
 * Re-fetches a stored title from its provider and saves the result (which
 * also restarts its staleness clock). Returns null when the provider no
 * longer has the title; throws when the provider can't be reached.
 */
export async function refreshMediaItem(item: MediaItem): Promise<MediaItemWithComic | null> {
  const fresh = await lookupMediaDetails(item);
  if (!fresh) return null;
  return prisma.mediaItem.update({
    where: { id: item.id },
    data: metadataUpdateData(item, await withFullPeople(fresh)),
    include: mediaItemInclude,
  });
}

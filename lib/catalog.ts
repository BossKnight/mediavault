import type { Prisma } from "@prisma/client";
import { readAuthor } from "@/lib/book-author";
import { correctBookDetails, correctedShortGenres, withCorrectedBook } from "@/lib/book-details";
import { readBookKind } from "@/lib/book-kind";
import { bookOwnTitle } from "@/lib/book-series";
import { copyIsbns } from "@/lib/copy-isbns";
import { bestCoverUrl } from "@/lib/covers";
import { describeComicSeries, readComicSeries } from "@/lib/comic-series";
import { correctDetails } from "@/lib/detail-corrections";
import { type CopyFields, copiesSummary, legacyCopies } from "@/lib/copies";
import { shownBoxes } from "@/lib/game-boxes/shown-boxes";
import { describeRuns } from "@/lib/number-runs";
import { toCatalogPhoto } from "@/lib/photo-url";
import { normalizePlatforms } from "@/lib/platforms";
import { correctScreenDetails } from "@/lib/screen-details";
import { ownedVolumes } from "@/lib/volumes";
import { automaticSeries, effectiveSeries } from "@/lib/movie-series";
import {
  getDisplayTitle,
  hasImdbData,
  hasPublisher,
  type CatalogEntry,
  type MediaType,
  type OwnershipStatus,
} from "@/types/media";

/** A title with what only comics and manga have, which is empty for every other type. */
export const mediaItemInclude = {
  comic: { omit: { mediaItemId: true, issueOrder: true } },
  keyReasons: { select: { category: true, description: true }, orderBy: { position: "asc" } },
} satisfies Prisma.MediaItemInclude;

export type MediaItemWithComic = Prisma.MediaItemGetPayload<{ include: typeof mediaItemInclude }>;

/** Shared Prisma include so every route returns the same joined shape. */
export const catalogEntryInclude = {
  mediaItem: { include: mediaItemInclude },
  copies: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
  images: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
  // Only those to show. The rest are loaded when choosing one (lib/game-boxes/choices.ts).
  boxes: { where: { OR: [{ isDefault: true }, { isChosen: true }] } },
} satisfies Prisma.UserMediaProgressInclude;

type ProgressWithMediaItem = Prisma.UserMediaProgressGetPayload<{
  include: typeof catalogEntryInclude;
}>;

/** The platforms whose boxes matter: those owned, or the one wanted. */
export function boxPlatforms(row: ProgressWithMediaItem, copies: CopyFields[]): string[] {
  if (row.ownership === "OWNED") return copiesSummary(copies).platforms;
  return row.wantedFormat ? normalizePlatforms([row.wantedFormat]) : [];
}

/** The series a comic or manga is filed under, before the list it's on adds a year to tell runs apart. */
function readSeriesLabel(row: ProgressWithMediaItem): string | undefined {
  if (row.mediaItem.mediaType === "MANGA") return getDisplayTitle(row);
  if (row.mediaItem.mediaType !== "COMIC") return undefined;
  return readComicSeries(row.mediaItem, row.seriesOverride)?.name;
}

function automaticSeriesName(row: ProgressWithMediaItem): string | null {
  const mediaItem = withCorrectedBook(row);
  if (mediaItem.mediaType !== "COMIC") return automaticSeries(mediaItem)?.name ?? null;
  const series = readComicSeries(mediaItem);
  return series && describeComicSeries(series);
}

const toComic = (comic: NonNullable<MediaItemWithComic["comic"]>) => ({
  ...comic,
  coverDate: comic.coverDate?.toISOString() ?? null,
  firstVolumeDate: comic.firstVolumeDate?.toISOString() ?? null,
  latestVolumeDate: comic.latestVolumeDate?.toISOString() ?? null,
});

/** Converts a Prisma UserMediaProgress + MediaItem row into the API/UI shape. */
export function toCatalogEntry(row: ProgressWithMediaItem): CatalogEntry {
  const mediaType = row.mediaItem.mediaType as MediaType;
  // An entry with no stored copies yet is read from its older fields.
  const legacy = row.copies.length === 0 ? legacyCopies(row, mediaType) : null;
  const readCopies = legacy
    ? legacy.copies.map((copy) => ({ id: null, ...copy }))
    : row.copies.map(({ id, format, edition, seasons, completeSeries, volumes, barcode, publisher, pageCount, publicationDate, country, language, translators, variantName, variantCoverUrl, completeness, hasBox, hasManual, region }) => ({
        id,
        format,
        edition,
        seasons,
        completeSeries,
        barcode,
        ...(mediaType === "MANGA" ? { volumes } : {}),
        ...(mediaType === "BOOK" ? { publisher, pageCount, publicationDate, country, language, translators } : {}),
        ...(mediaType === "COMIC" ? { variantName, variantCoverUrl } : {}),
        ...(mediaType === "GAME" ? { completeness, hasBox, hasManual, region } : {}),
      }));
  const correctedItem = withCorrectedBook(row);
  const isbns = mediaType === "BOOK" ? copyIsbns(row.mediaItem.isbn, readCopies) : null;
  const copies = isbns ? readCopies.map((copy, index) => ({ ...copy, isbn: isbns[index] ?? null })) : readCopies;
  const seriesNumber = effectiveSeries(correctedItem, row.seriesOverride)?.numberLabel;
  const seriesLabel = readSeriesLabel(row);
  const shortGenres = correctedShortGenres(row);
  const { details, automaticDetails } = mediaType === "BOOK" ? correctBookDetails(row) : correctDetails(row);
  const { screen, automaticScreen } = hasImdbData(mediaType) ? correctScreenDetails(row) : {};
  return {
    id: row.id,
    ownership: row.ownership as OwnershipStatus,
    rating: row.rating,
    reviewNotes: row.reviewNotes,
    ...copiesSummary(copies),
    copies,
    ...(mediaType === "MANGA" && { volumeRuns: describeRuns(ownedVolumes(copies)) }),
    images: row.images.map(toCatalogPhoto),
    ...(mediaType === "GAME" && { boxes: shownBoxes(row.boxes, boxPlatforms(row, copies)) }),
    seasonsNeedReview: legacy?.seasonsGuessed ?? false,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    titleOverride: row.titleOverride,
    coverUrlOverride: row.coverUrlOverride,
    seriesOverride: row.seriesOverride,
    seriesPosition: row.seriesPosition,
    sortTitle: row.sortTitle,
    ...(seriesNumber && { seriesNumber }),
    ...(seriesLabel && { seriesLabel }),
    ...(shortGenres && { shortGenres }),
    bookKindOverride: row.bookKindOverride,
    wantedFormat: row.wantedFormat,
    ...(mediaType === "BOOK" && { illustrators: row.illustrators }),
    ...(screen && { englishTitle: row.englishTitle, outline: row.outline, automaticScreen }),
    ...(!hasPublisher(mediaType) && { automaticDetails }),
    mediaItem: {
      id: row.mediaItem.id,
      source: row.mediaItem.source,
      externalId: row.mediaItem.externalId,
      mediaType: row.mediaItem.mediaType as MediaType,
      // Only books have a number to show instead.
      title: seriesNumber ? bookOwnTitle(correctedItem) : row.mediaItem.title,
      // A comic shows the cover its owner has. With several copies, that's the first one's.
      coverUrl: copies[0]?.variantCoverUrl ?? bestCoverUrl(row.mediaItem.coverUrl),
      ...details,
      ...(mediaType === "GAME" && { metacriticScore: row.mediaItem.metacriticScore }),
      ...(mediaType === "BOOK" && {
        author: readAuthor(correctedItem.creator),
        bookKind: readBookKind(correctedItem),
      }),
      isbn: row.mediaItem.isbn,
      imdbId: row.mediaItem.imdbId,
      imdbRating: row.mediaItem.imdbRating,
      imdbVotes: row.mediaItem.imdbVotes,
      seriesName: automaticSeriesName(row),
      comic: row.mediaItem.comic && toComic(row.mediaItem.comic),
      keyReasons: row.mediaItem.keyReasons,
      ...(screen && { screen }),
    },
  };
}

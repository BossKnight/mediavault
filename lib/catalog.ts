import type { Prisma } from "@prisma/client";
import { readAuthor } from "@/lib/book-author";
import { correctBookDetails, correctedShortGenres, withCorrectedBook } from "@/lib/book-details";
import { readBookKind } from "@/lib/book-kind";
import { bookOwnTitle } from "@/lib/book-series";
import { copyIsbns } from "@/lib/copy-isbns";
import { bestCoverUrl } from "@/lib/covers";
import { describeComicSeries, readComicSeries } from "@/lib/comic-series";
import { correctComicDetails, readCreatorCorrections } from "@/lib/comic-details";
import { correctDetails } from "@/lib/detail-corrections";
import { type CopyFields, copiesSummary, legacyCopies } from "@/lib/copies";
import { shownBoxes } from "@/lib/game-boxes/shown-boxes";
import { describeRuns } from "@/lib/number-runs";
import { toCatalogPhoto } from "@/lib/photo-url";
import { normalizePlatforms } from "@/lib/platforms";
import { correctScreenDetails } from "@/lib/screen-details";
import { scoresOnPlatforms } from "@/lib/metacritic";
import { ownedVolumes } from "@/lib/volumes";
import { automaticSeries, effectiveSeries } from "@/lib/movie-series";
import {
  getDisplayTitle,
  hasImdbData,
  hasPublisher,
  type CatalogCopy,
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
  if (row.seriesGroup) return row.seriesGroup;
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

/** The details to show, with the user's corrections in place. */
function correctedDetails(row: ProgressWithMediaItem, copies: CatalogCopy[]) {
  const { mediaType } = row.mediaItem;
  if (hasPublisher(mediaType)) return correctComicDetails(row, copies);
  return mediaType === "BOOK" ? correctBookDetails(row) : correctDetails(row);
}

/** Converts a Prisma UserMediaProgress + MediaItem row into the API/UI shape. */
export function toCatalogEntry(row: ProgressWithMediaItem): CatalogEntry {
  const mediaType = row.mediaItem.mediaType as MediaType;
  // An entry with no stored copies yet is read from its older fields.
  const legacy = row.copies.length === 0 ? legacyCopies(row, mediaType) : null;
  const readCopies = legacy
    ? legacy.copies.map((copy) => ({ id: null, ...copy }))
    : row.copies.map(({ id, format, edition, seasons, completeSeries, volumes, barcode, publisher, pageCount, publicationDate, country, language, translators, variantName, variantCoverUrl, variantLetter, completeness, hasBox, hasManual, region }) => ({
        id,
        format,
        edition,
        seasons,
        completeSeries,
        barcode,
        ...(mediaType === "MANGA" ? { volumes, language } : {}),
        ...(mediaType === "BOOK" ? { publisher, pageCount, publicationDate, country, language, translators } : {}),
        ...(mediaType === "COMIC" ? { variantName, variantCoverUrl, variantLetter, pageCount, language } : {}),
        ...(mediaType === "GAME" ? { completeness, hasBox, hasManual, region } : {}),
      }));
  const correctedItem = withCorrectedBook(row);
  const isbns = mediaType === "BOOK" ? copyIsbns(row.mediaItem.isbn, readCopies) : null;
  const copies = isbns ? readCopies.map((copy, index) => ({ ...copy, isbn: isbns[index] ?? null })) : readCopies;
  const seriesNumber = effectiveSeries(correctedItem, row.seriesOverride)?.numberLabel;
  const seriesLabel = readSeriesLabel(row);
  const shortGenres = correctedShortGenres(row);
  const { details, automaticDetails } = correctedDetails(row, copies);
  const { screen, automaticScreen } = hasImdbData(mediaType) ? correctScreenDetails(row) : {};
  // Only books have a number to show instead.
  const title = "title" in details ? details.title : (seriesNumber ? bookOwnTitle(correctedItem) : row.mediaItem.title);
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
    ...(hasPublisher(mediaType) && { creatorsOverride: readCreatorCorrections(row), seriesGroup: row.seriesGroup }),
    ...(screen && { englishTitle: row.englishTitle, outline: row.outline, automaticScreen }),
    automaticDetails,
    mediaItem: {
      id: row.mediaItem.id,
      source: row.mediaItem.source,
      externalId: row.mediaItem.externalId,
      mediaType: row.mediaItem.mediaType as MediaType,
      // A comic shows the cover its owner has. With several copies, that's the first one's.
      coverUrl: copies[0]?.variantCoverUrl ?? bestCoverUrl(row.mediaItem.coverUrl),
      comic: null,
      ...details,
      title,
      ...(title !== row.mediaItem.title && { providerTitle: row.mediaItem.title }),
      ...(mediaType === "GAME" && { metacriticScores: scoresOnPlatforms(row.mediaItem.metacriticScores, boxPlatforms(row, copies)) }),
      ...(mediaType === "BOOK" && {
        author: readAuthor(correctedItem.creator),
        bookKind: readBookKind(correctedItem),
      }),
      isbn: row.mediaItem.isbn,
      imdbId: row.mediaItem.imdbId,
      imdbRating: row.mediaItem.imdbRating,
      imdbVotes: row.mediaItem.imdbVotes,
      seriesName: automaticSeriesName(row),
      keyReasons: row.mediaItem.keyReasons,
      ...(screen && { screen }),
    },
  };
}

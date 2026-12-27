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

/** The copies to show, each with what its media type has. */
function readCopies(row: ProgressWithMediaItem): { copies: CatalogCopy[]; seasonsGuessed: boolean } {
  const mediaType = row.mediaItem.mediaType as MediaType;
  // An entry with no stored copies yet is read from its older fields.
  const legacy = row.copies.length === 0 ? legacyCopies(row, mediaType) : null;
  const copies = legacy
    ? legacy.copies.map((copy) => ({ id: null, ...copy }))
    : row.copies.map((copy) => toCatalogCopy(copy, mediaType));
  const isbns = mediaType === "BOOK" ? copyIsbns(row.mediaItem.isbn, copies) : null;
  return {
    copies: isbns ? copies.map((copy, index) => ({ ...copy, isbn: isbns[index] ?? null })) : copies,
    seasonsGuessed: legacy?.seasonsGuessed ?? false,
  };
}

function toCatalogCopy(copy: ProgressWithMediaItem["copies"][number], mediaType: MediaType) {
  const { id, format, edition, seasons, completeSeries, barcode, volumes, language, pageCount } = copy;
  const { publisher, publicationDate, country, translators } = copy;
  const { variantName, variantCoverUrl, variantLetter } = copy;
  const { completeness, hasBox, hasManual, region } = copy;
  return {
    id,
    format,
    edition,
    seasons,
    completeSeries,
    barcode,
    ...(mediaType === "MANGA" && { volumes, language }),
    ...(mediaType === "BOOK" && { publisher, pageCount, publicationDate, country, language, translators }),
    ...(mediaType === "COMIC" && { variantName, variantCoverUrl, variantLetter, pageCount, language }),
    ...(mediaType === "GAME" && { completeness, hasBox, hasManual, region }),
  };
}

/** The user's own values, which the Edit window starts from. */
function readOwnValues(row: ProgressWithMediaItem) {
  const mediaType = row.mediaItem.mediaType as MediaType;
  return {
    titleOverride: row.titleOverride,
    coverUrlOverride: row.coverUrlOverride,
    seriesOverride: row.seriesOverride,
    seriesPosition: row.seriesPosition,
    sortTitle: row.sortTitle,
    bookKindOverride: row.bookKindOverride,
    wantedFormat: row.wantedFormat,
    ...(mediaType === "BOOK" && { illustrators: row.illustrators }),
    ...(hasPublisher(mediaType) && { creatorsOverride: readCreatorCorrections(row), seriesGroup: row.seriesGroup }),
    ...(hasImdbData(mediaType) && { englishTitle: row.englishTitle, outline: row.outline }),
  };
}

/** The title as the user has it, with their corrections in place. */
function toMediaItem(
  row: ProgressWithMediaItem,
  copies: CatalogCopy[],
  details: ReturnType<typeof correctedDetails>["details"],
  seriesNumber: string | undefined,
) {
  const { mediaItem } = row;
  const mediaType = mediaItem.mediaType as MediaType;
  const correctedItem = withCorrectedBook(row);
  // Only books have a number to show instead.
  const title = "title" in details ? details.title : seriesNumber ? bookOwnTitle(correctedItem) : mediaItem.title;
  return {
    id: mediaItem.id,
    source: mediaItem.source,
    externalId: mediaItem.externalId,
    mediaType,
    // A comic shows the cover its owner has. With several copies, that's the first one's.
    coverUrl: copies[0]?.variantCoverUrl ?? bestCoverUrl(mediaItem.coverUrl),
    comic: null,
    ...details,
    title,
    ...(title !== mediaItem.title && { providerTitle: mediaItem.title }),
    ...(mediaType === "GAME" && {
      metacriticScores: scoresOnPlatforms(mediaItem.metacriticScores, boxPlatforms(row, copies)),
    }),
    ...(mediaType === "BOOK" && { author: readAuthor(correctedItem.creator), bookKind: readBookKind(correctedItem) }),
    isbn: mediaItem.isbn,
    imdbId: mediaItem.imdbId,
    imdbRating: mediaItem.imdbRating,
    imdbVotes: mediaItem.imdbVotes,
    seriesName: automaticSeriesName(row),
    keyReasons: mediaItem.keyReasons,
  };
}

/** Converts a Prisma UserMediaProgress + MediaItem row into the API/UI shape. */
export function toCatalogEntry(row: ProgressWithMediaItem): CatalogEntry {
  const mediaType = row.mediaItem.mediaType as MediaType;
  const { copies, seasonsGuessed } = readCopies(row);
  const seriesNumber = effectiveSeries(withCorrectedBook(row), row.seriesOverride)?.numberLabel;
  const seriesLabel = readSeriesLabel(row);
  const shortGenres = correctedShortGenres(row);
  const { details, automaticDetails } = correctedDetails(row, copies);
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
    seasonsNeedReview: seasonsGuessed,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...readOwnValues(row),
    ...(seriesNumber && { seriesNumber }),
    ...(seriesLabel && { seriesLabel }),
    ...(shortGenres && { shortGenres }),
    ...(screen && { automaticScreen }),
    automaticDetails,
    mediaItem: { ...toMediaItem(row, copies, details, seriesNumber), ...(screen && { screen }) },
  };
}

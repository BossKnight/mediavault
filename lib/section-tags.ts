import type { Prisma } from "@prisma/client";
import { readAuthor } from "@/lib/book-author";
import { correctedCreator, correctedShortGenres, withCorrectedBook } from "@/lib/book-details";
import { readBookKind } from "@/lib/book-kind";
import { loadComicSeries } from "@/lib/comic-series";
import { correctedGenres, correctedReleaseDate } from "@/lib/detail-corrections";
import { copiesSummary, legacyCopies } from "@/lib/copies";
import { prisma } from "@/lib/prisma";
import { titleSortKey } from "@/lib/title-order";
import { ownedVolumes } from "@/lib/volumes";
import {
  NOT_SET,
  NO_DATE,
  NO_GENRE,
  NO_SERIES,
  UNKNOWN_AUTHOR,
  bookKindLabel,
  getDisplayTitle,
  hasPublisher,
  platformName,
  releasePeriods,
  type FilterKey,
  type MediaType,
  type OwnershipStatus,
} from "@/types/media";

/** One entry's place in a filter. */
export interface FilterTag {
  value: string;
  label: string;
  // What the A to Z order reads. Null goes last, for "Unknown author".
  sortKey: string | null;
}

export interface TaggedEntry {
  id: string;
  // What it adds to each place: itself, or an owned manga's volumes.
  count: number;
  tags: Partial<Record<FilterKey, FilterTag[]>>;
}

/** One section of the vault or wishlist. */
export interface ListSection {
  ownership: OwnershipStatus;
  mediaType: MediaType;
}

/** One entry's tag for a value, with the name it's shown by and the one it's filed by where those differ. */
export function makeTag(value: string, fields: Partial<Omit<FilterTag, "value">> = {}): FilterTag {
  const label = fields.label ?? value;
  return { label, sortKey: label, ...fields, value };
}

/** Where entries go that have nothing to be filed under. */
const makeLastTag = (value: string) => makeTag(value, { sortKey: null });

const tagSelect = {
  id: true,
  titleOverride: true,
  bookKindOverride: true,
  wantedFormat: true,
  platforms: true,
  platform: true,
  ownedSeasons: true,
  completeSeries: true,
  releaseDateOverride: true,
  genresOverride: true,
  authorsOverride: true,
  subjectsOverride: true,
  copies: { select: { format: true, edition: true, seasons: true, completeSeries: true, volumes: true } },
  mediaItem: { select: { mediaType: true, title: true, genres: true, creator: true, releaseDate: true } },
} satisfies Prisma.UserMediaProgressSelect;

type TagRow = Prisma.UserMediaProgressGetPayload<{ select: typeof tagSelect }>;

/**
 * Platforms and formats, read the way the list shows them. Older entries keep
 * theirs in other fields and other spellings ("PlayStation 2" for "PS2"),
 * which a database filter would miss.
 */
function formatTags(row: TagRow, { ownership, mediaType }: ListSection): FilterTag[] {
  if (mediaType === "BOOK") return [makeTag(bookKindLabel(row.bookKindOverride ?? readBookKind(withCorrectedBook(row))))];
  const makeFormatTag = (name: string) => makeTag(name, { label: platformName(name) });
  if (ownership === "WISHLIST") return [row.wantedFormat ? makeFormatTag(row.wantedFormat) : makeLastTag(NOT_SET)];
  const copies = row.copies.length > 0 ? row.copies : legacyCopies(row, mediaType).copies;
  return copiesSummary(copies).platforms.map(makeFormatTag);
}

function authorTag(row: TagRow): FilterTag {
  const author = readAuthor(correctedCreator(row));
  return author ? makeTag(author.name, { sortKey: author.filedAs }) : makeLastTag(UNKNOWN_AUTHOR);
}

function genreTags(row: TagRow): FilterTag[] {
  const genres = correctedShortGenres(row) ?? [...new Set(correctedGenres(row))];
  return genres.length > 0 ? genres.map((genre) => makeTag(genre)) : [makeLastTag(NO_GENRE)];
}

function dateTags(row: TagRow): FilterTag[] {
  const periods = releasePeriods(correctedReleaseDate(row)?.toISOString() ?? null);
  return periods.map((period) => (period === NO_DATE ? makeLastTag(period) : makeTag(period)));
}

/** Every entry in one section, with its place in each of the section's filters. */
export async function loadTaggedEntries(userId: string, section: ListSection): Promise<TaggedEntry[]> {
  const { ownership, mediaType } = section;
  const [rows, comicSeries] = await Promise.all([
    prisma.userMediaProgress.findMany({ where: { userId, ownership, mediaItem: { mediaType } }, select: tagSelect }),
    hasPublisher(mediaType) ? loadComicSeries(userId) : null,
  ]);
  return rows.map((row) => {
    // A manga entry is a whole series.
    const series = comicSeries?.get(row.id)?.name ?? (mediaType === "MANGA" ? getDisplayTitle(row) : undefined);
    return {
      id: row.id,
      count: mediaType === "MANGA" && ownership === "OWNED" ? ownedVolumes(row.copies).length : 1,
      tags: {
        format: formatTags(row, section),
        author: [authorTag(row)],
        series: [series ? makeTag(series, { sortKey: titleSortKey(series) }) : makeLastTag(NO_SERIES)],
        genre: genreTags(row),
        date: dateTags(row),
      },
    };
  });
}

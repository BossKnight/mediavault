import { formatPublicationDate } from "@/lib/publication-date";
import { formatReleaseDate, publicationHeading } from "@/lib/publication-facts";
import {
  getDisplayTitle,
  platformName,
  type BookPrinting,
  type CatalogEntry,
  type CatalogSort,
  type MediaType,
} from "@/types/media";

// A book can fit many genres, which would swamp the row.
const MAX_GENRES = 3;

export interface TableColumn {
  // What clicking its heading sorts by.
  sort: CatalogSort;
  label: string;
  // One line, or one for each copy where a book's copies differ.
  read: (entry: CatalogEntry) => (string | null)[];
  isNumeric?: boolean;
  // Long names, which would otherwise make the table too wide.
  canWrap?: boolean;
  // The column whose text opens the entry.
  isName?: boolean;
}

export interface PrintingLine extends Pick<BookPrinting, "publisher" | "pageCount" | "publicationDate"> {
  isbn: string | null;
  format: string | null;
}

/** What to show of a book's copies, once for those that are alike. */
export function printingLines({ copies, mediaItem }: CatalogEntry): PrintingLine[] {
  // A book added by title says only when it first came out.
  const year = mediaItem.releaseDate?.slice(0, 4) ?? null;
  const blank = { isbn: mediaItem.isbn, format: null, publisher: null, pageCount: null, publicationDate: year };
  const lines = copies.map((copy) => ({
    isbn: copy.isbn ?? null,
    format: copy.format && platformName(copy.format),
    publisher: copy.publisher ?? null,
    pageCount: copy.pageCount ?? null,
    publicationDate: copy.publicationDate ?? year,
  }));
  const different = new Map(lines.map((line) => [JSON.stringify(line), line]));
  return different.size > 0 ? [...different.values()] : [blank];
}

/**
 * A book's copies as the table shows them. It has no ISBN column, so copies
 * that differ only by ISBN would look like the same line twice.
 */
function tableLines(entry: CatalogEntry): PrintingLine[] {
  const lines = printingLines(entry).map((line) => ({ ...line, isbn: null }));
  return [...new Map(lines.map((line) => [JSON.stringify(line), line])).values()];
}

export interface PublicationName {
  // With its start year, such as "Avengers (2016)". The title, when it's outside any series.
  series: string;
  // "#8", or the title when it has no number. Null when `series` says it all.
  issue: string | null;
}

/** How a comic is listed: under its series, by number or else by title. */
export function comicName(entry: CatalogEntry): PublicationName {
  const { comic } = entry.mediaItem;
  const title = getDisplayTitle(entry);
  const { badge, subtitle } = publicationHeading(title, comic);
  const number = badge ?? (comic?.issueNumber ? `#${comic.issueNumber}` : null);
  const { seriesLabel } = entry;
  if (!seriesLabel) return { series: title, issue: null };
  // The list adds the year itself where it holds several runs of a name.
  const startYear = seriesLabel === comic?.seriesName ? comic.seriesStartYear : null;
  return {
    series: startYear ? `${seriesLabel} (${startYear})` : seriesLabel,
    issue: (number && [number, subtitle].filter(Boolean).join(": ")) ?? (title === seriesLabel ? null : title),
  };
}

/** A book's genres from the short list that the filter uses, not the many subjects it's stored with. */
export const genresOf = ({ shortGenres }: CatalogEntry) => shortGenres ?? [];

/** When a comic or a manga's first volume came out, as an ISO date. */
export const releasedOn = ({ mediaItem }: CatalogEntry) => mediaItem.comic?.firstVolumeDate ?? mediaItem.releaseDate;

const releaseColumn: TableColumn = {
  sort: "released",
  label: "Release date",
  read: (entry) => {
    const date = releasedOn(entry);
    return [date && formatReleaseDate(date)];
  },
};

const publisherColumn: TableColumn = {
  sort: "publisher",
  label: "Publisher",
  read: ({ mediaItem }) => [mediaItem.comic?.publisher ?? null],
  canWrap: true,
};

const BOOK_COLUMNS: TableColumn[] = [
  { sort: "author", label: "Author", read: ({ mediaItem }) => [mediaItem.author?.name ?? null], canWrap: true },
  { sort: "title", label: "Title", read: (entry) => [getDisplayTitle(entry)], isName: true, canWrap: true },
  { sort: "format", label: "Format", read: (entry) => tableLines(entry).map(({ format }) => format), canWrap: true },
  {
    sort: "pages",
    label: "Pages",
    read: (entry) => tableLines(entry).map(({ pageCount }) => (pageCount ? String(pageCount) : null)),
    isNumeric: true,
  },
  { sort: "publisher", label: "Publisher", read: (entry) => tableLines(entry).map(({ publisher }) => publisher), canWrap: true },
  {
    sort: "released",
    label: "Publication date",
    read: (entry) =>
      tableLines(entry).map(({ publicationDate }) => publicationDate && formatPublicationDate(publicationDate)),
  },
  {
    sort: "genre",
    label: "Genre",
    read: (entry) => [genresOf(entry).slice(0, MAX_GENRES).join(", ") || null],
    canWrap: true,
  },
];

const COMIC_COLUMNS: TableColumn[] = [
  { sort: "series", label: "Series", read: (entry) => [comicName(entry).series], isName: true, canWrap: true },
  { sort: "issue", label: "Issue", read: (entry) => [comicName(entry).issue], canWrap: true },
  publisherColumn,
  releaseColumn,
];

const MANGA_COLUMNS: TableColumn[] = [
  { sort: "series", label: "Series", read: (entry) => [getDisplayTitle(entry)], isName: true, canWrap: true },
  { sort: "issue", label: "Volumes owned", read: ({ volumeRuns }) => [volumeRuns || null], canWrap: true },
  publisherColumn,
  releaseColumn,
];

const TABLE_COLUMNS: Partial<Record<MediaType, TableColumn[]>> = {
  BOOK: BOOK_COLUMNS,
  COMIC: COMIC_COLUMNS,
  MANGA: MANGA_COLUMNS,
};

/** The columns of a section's table, or none where it has only the plain list. */
export function tableColumns(mediaType: MediaType): TableColumn[] {
  return TABLE_COLUMNS[mediaType] ?? [];
}

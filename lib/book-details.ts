import type { MediaItem, UserMediaProgress } from "@prisma/client";
import { readAuthor } from "@/lib/book-author";
import { readEntryGenres } from "@/lib/book-genres";
import type { BookKind, CatalogEntry, MediaType } from "@/types/media";

type AutomaticDetails = NonNullable<CatalogEntry["automaticDetails"]>;

interface CorrectedAuthors {
  authorsOverride: string[];
  mediaItem: Pick<MediaItem, "creator">;
}

interface CorrectedSubjects extends CorrectedAuthors {
  subjectsOverride: string[];
  mediaItem: Pick<MediaItem, "creator" | "genres">;
}

interface CorrectedGenres extends CorrectedSubjects {
  genresOverride: string[];
  bookKindOverride: BookKind | null;
  mediaItem: Pick<MediaItem, "creator" | "genres" | "title"> & { mediaType: MediaType };
}

type BookRow = CorrectedGenres &
  Pick<UserMediaProgress, "subtitleOverride" | "overviewOverride"> & {
    mediaItem: Pick<MediaItem, "authors" | "subtitle" | "overview" | "releaseDate">;
  };

/** Names as they're shown, once each. */
function tidyNames(names: (string | null)[]): string[] {
  return [...new Set(names.flatMap((name) => readAuthor(name)?.name ?? []))];
}

/** The author a book is filed under, as the user has it. Other types have no authors to correct. */
export const correctedCreator = ({ authorsOverride, mediaItem }: CorrectedAuthors): string | null =>
  authorsOverride[0] ?? mediaItem.creator;

/** A title with the user's authors and subjects in place, which its series, genres and kind are read from. */
export function withCorrectedBook<Row extends CorrectedSubjects>(row: Row): Row["mediaItem"] {
  const { subjectsOverride, mediaItem } = row;
  const genres = subjectsOverride.length > 0 ? subjectsOverride : mediaItem.genres;
  return { ...mediaItem, creator: correctedCreator(row), genres };
}

/** The short genres of a book, comic or manga, as the user has them. */
export function correctedShortGenres(row: CorrectedGenres): string[] | undefined {
  const isCorrected = row.mediaItem.mediaType === "BOOK" && row.genresOverride.length > 0;
  return isCorrected ? row.genresOverride : readEntryGenres({ ...row, mediaItem: withCorrectedBook(row) });
}

/** Every author of a book, as the user has them. */
export function correctedAuthors({ authorsOverride, mediaItem }: {
  authorsOverride: string[];
  mediaItem: Pick<MediaItem, "creator" | "authors">;
}): string[] {
  // The creator comes first because the book is filed under it.
  return tidyNames(authorsOverride.length > 0 ? authorsOverride : [mediaItem.creator, ...mediaItem.authors]);
}

/** A book's details with the user's corrections in place, and what the provider says for each one corrected. */
export function correctBookDetails(row: BookRow) {
  const { mediaItem } = row;
  const { creator, genres } = withCorrectedBook(row);
  const automaticDetails: AutomaticDetails = {
    ...(row.subtitleOverride && { subtitle: mediaItem.subtitle }),
    ...(row.authorsOverride.length > 0 && { authors: correctedAuthors({ authorsOverride: [], mediaItem }) }),
    ...(row.subjectsOverride.length > 0 && { genres: mediaItem.genres }),
    ...(row.genresOverride.length > 0 && { shortGenres: correctedShortGenres({ ...row, genresOverride: [] }) }),
    ...(row.overviewOverride && { overview: mediaItem.overview }),
  };
  return {
    details: {
      releaseDate: mediaItem.releaseDate?.toISOString() ?? null,
      creator,
      genres,
      overview: row.overviewOverride ?? mediaItem.overview,
      subtitle: row.subtitleOverride ?? mediaItem.subtitle,
      authors: correctedAuthors(row),
    },
    automaticDetails,
  };
}

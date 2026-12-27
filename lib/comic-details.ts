import type { ComicDetail, MediaItem, UserMediaProgress } from "@prisma/client";
import { correctedShortGenres } from "@/lib/book-details";
import { publicationHeading } from "@/lib/publication-facts";
import { type CatalogCopy, type CatalogEntry, type CreatorCorrections } from "@/types/media";

type AutomaticDetails = NonNullable<CatalogEntry["automaticDetails"]>;
type Comic = NonNullable<CatalogEntry["mediaItem"]["comic"]>;
type StoredComic = Omit<ComicDetail, "mediaItemId" | "issueOrder">;

type ComicRow = Parameters<typeof correctedShortGenres>[0] &
  Pick<
    UserMediaProgress,
    | "releaseDateOverride"
    | "publisherOverride"
    | "overviewOverride"
    | "charactersOverride"
    | "creatorsOverride"
    | "storyTitleOverride"
    | "imprintOverride"
    | "issueNumberOverride"
    | "coverDateOverride"
  > & { mediaItem: Pick<MediaItem, "overview" | "releaseDate"> & { comic: StoredComic | null } };

const toComic = (comic: StoredComic): Comic => ({
  ...comic,
  coverDate: comic.coverDate?.toISOString() ?? null,
  firstVolumeDate: comic.firstVolumeDate?.toISOString() ?? null,
  latestVolumeDate: comic.latestVolumeDate?.toISOString() ?? null,
});

/** The names the user typed for each job, as stored. The API checks them before they're saved. */
export function readCreatorCorrections({ creatorsOverride }: Pick<UserMediaProgress, "creatorsOverride">) {
  return (creatorsOverride ?? {}) as CreatorCorrections;
}

/** "Avengers #8" or "Saga Vol. 1: Chapter One" with the user's number and story in place. Other titles stay as they are. */
function correctedTitle(title: string, automatic: Comic | null, corrected: Comic | null): string {
  const { name, badge, subtitle } = publicationHeading(title, automatic);
  if (!badge || !corrected?.issueNumber) return title;
  if (badge.startsWith("#")) return `${name} #${corrected.issueNumber}`;
  const story = corrected.storyTitle === automatic?.storyTitle ? subtitle : corrected.storyTitle;
  return `${name} Vol. ${corrected.issueNumber}${story ? `: ${story}` : ""}`;
}

/** The provider's own title kept apart from the series, for a comic whose title names both. */
const withStoryTitle = (comic: Comic, title: string): Comic => ({
  ...comic,
  storyTitle: comic.storyTitle ?? publicationHeading(title, comic).subtitle,
});

/** A comic without a release date is stored with its cover date in that place, so the two change together. */
function correctedRelease(row: ComicRow): string | null {
  const { releaseDate, comic } = row.mediaItem;
  const isCoverDate = releaseDate && releaseDate.getTime() === comic?.coverDate?.getTime();
  const automatic = (isCoverDate && row.coverDateOverride) || releaseDate;
  return (row.releaseDateOverride ?? automatic)?.toISOString() ?? null;
}

/** What a manga or comic says when its provider has nothing on it, as for one added by hand. */
const blankComic = (title: string): Comic => ({
  seriesName: title,
  seriesStartYear: null,
  issueNumber: null,
  publisher: null,
});

/**
 * A comic or manga's details with the user's corrections in place, and what the
 * provider says for whatever can be corrected. The first copy's pages and
 * language stand for the title's.
 */
export function correctComicDetails(row: ComicRow, copies: CatalogCopy[]) {
  const { mediaItem } = row;
  const { Writer: writers } = readCreatorCorrections(row);
  const automatic = mediaItem.comic ? withStoryTitle(toComic(mediaItem.comic), mediaItem.title) : null;
  const corrections = {
    ...(row.charactersOverride.length > 0 && { characters: row.charactersOverride }),
    ...(row.storyTitleOverride && { storyTitle: row.storyTitleOverride }),
    ...(row.imprintOverride && { imprint: row.imprintOverride }),
    ...(row.issueNumberOverride && { issueNumber: row.issueNumberOverride }),
    ...(row.coverDateOverride && { coverDate: row.coverDateOverride.toISOString() }),
    ...(row.publisherOverride && { publisher: row.publisherOverride }),
    ...(copies[0]?.pageCount && { pageCount: copies[0].pageCount }),
    ...(copies[0]?.language && { language: copies[0].language }),
  };
  const isCorrected = Object.keys(corrections).length > 0;
  const comic = isCorrected ? { ...(automatic ?? blankComic(mediaItem.title)), ...corrections } : automatic;
  const title = correctedTitle(mediaItem.title, automatic, comic);

  const automaticDetails: AutomaticDetails = {
    ...(isCorrected && { comic: automatic }),
    ...(title !== mediaItem.title && { title: mediaItem.title }),
    ...(row.releaseDateOverride && { releaseDate: mediaItem.releaseDate?.toISOString() ?? null }),
    ...(row.overviewOverride && { overview: mediaItem.overview }),
    ...(row.genresOverride.length > 0 && { shortGenres: correctedShortGenres({ ...row, genresOverride: [] }) }),
  };
  return {
    details: {
      title,
      releaseDate: correctedRelease(row),
      creator: writers?.join(", ") || mediaItem.creator,
      genres: row.genresOverride.length > 0 ? row.genresOverride : mediaItem.genres,
      overview: row.overviewOverride ?? mediaItem.overview,
      comic,
    },
    automaticDetails,
  };
}

import type { Prisma } from "@prisma/client";
import { type FillableDetails, fillBlanks, hasBlanks } from "@/lib/blank-details";
import { lookupMediaDetails } from "@/lib/external-apis";
import { isVersionId } from "@/lib/external-apis/game-versions";
import { findGameDetails } from "@/lib/external-apis/igdb";
import { isIgdbConfigured } from "@/lib/external-apis/igdb-client";
import { lookupIsbn } from "@/lib/external-apis/openlibrary";
import { VerseDbLimitError, lookupVerseDbCode } from "@/lib/external-apis/versedb";
import { isIsbn } from "@/lib/isbn";
import { toPlot } from "@/lib/plot";
import { prisma } from "@/lib/prisma";
import { type Publication, fillPublication, publicationData } from "@/lib/publication";
import { screenData } from "@/lib/screen-details";
import { askTmdbInBatches } from "@/lib/tmdb-batches";
import type { MediaType, ScreenDetails } from "@/types/media";

const DAY_MS = 24 * 60 * 60 * 1000;
// A provider that has nothing today rarely has it tomorrow.
const DAILY_TRIES = 3;
const RETRY_EVERY_DAYS = 30;
// Leaves a scheduled run, which gets five minutes, time for books' printings, comics' people and to finish its last title.
const TIME_LIMIT_MS = 3 * 60 * 1000;
const TITLE_INTERVAL_MS = 1000;
const PRINTED_TYPES: string[] = ["BOOK", "COMIC", "MANGA"];
const VERSEDB_TYPES: string[] = ["COMIC", "MANGA"];

const titleInclude = {
  comic: true,
  progress: { where: { ownership: "OWNED" }, select: { copies: { select: { barcode: true } } } },
} satisfies Prisma.MediaItemInclude;
type Title = Prisma.MediaItemGetPayload<{ include: typeof titleInclude }>;

export interface MissingDetailsSummary {
  checked: number;
  updated: number;
}

/**
 * Whether today is one of a title's days to be looked up. Going by when it was
 * added spreads titles out without having to store when each was last tried.
 */
export function isDueToday(createdAt: Date, now: Date): boolean {
  const dayOf = (date: Date) => Math.floor(date.getTime() / DAY_MS);
  const age = dayOf(now) - dayOf(createdAt);
  return age < DAILY_TRIES || age % RETRY_EVERY_DAYS === 0;
}

const detailsOf = ({ releaseDate, coverUrl, overview, genres, creator }: Title): FillableDetails => ({
  releaseDate: releaseDate?.toISOString() ?? null,
  coverUrl,
  overview,
  genres,
  creator,
});

/**
 * Whether a comic or manga says nothing about how it was published. Titles saved
 * before those details were kept don't wait for their day.
 */
function lacksPublication({ comic }: Title): boolean {
  if (!comic) return false;
  return [comic.pageCount, comic.coverDate, comic.language, comic.firstVolumeDate].every((detail) => detail === null);
}

/**
 * Whether a manga's number of released volumes is unknown, or due to be checked
 * again because the series may have grown. Only VerseDB lists a series' volumes.
 */
function needsVolumeCount({ source, mediaType, comic, createdAt }: Title, now: Date): boolean {
  if (source !== "VERSEDB" || mediaType !== "MANGA" || !comic) return false;
  return comic.volumeCount === null || (comic.seriesStatus !== "Completed" && isDueToday(createdAt, now));
}

const isOnTmdb = ({ source }: Title) => source === "TMDB";

/** Titles saved before studios, durations and the like were kept don't wait for their day. */
const lacksScreenDetails = (title: Title) => isOnTmdb(title) && title.language === null;

/** A show is checked again now and then, because it may have ended or come back. */
const needsScreenDetails = (title: Title, now: Date) =>
  lacksScreenDetails(title) || (isOnTmdb(title) && title.mediaType === "TV" && isDueToday(title.createdAt, now));

const needsPublication = (title: Title, now: Date) => lacksPublication(title) || needsVolumeCount(title, now);

/** Whether a title lacks something worth looking for. Movies and TV shows are all stored without a creator. */
function isIncomplete(title: Title): boolean {
  const isPrinted = PRINTED_TYPES.includes(title.mediaType);
  return hasBlanks(detailsOf(title), isPrinted ? undefined : ["releaseDate", "coverUrl", "overview", "genres"]);
}

/** The ISBN stored with a title, or scanned on a copy of it. */
function findIsbn({ isbn, progress }: Title): string | null {
  const scanned = progress.flatMap(({ copies }) => copies.map(({ barcode }) => barcode));
  return [isbn, ...scanned].find((code) => code && isIsbn(code)) ?? null;
}

interface BookNames {
  authors: string[];
  subtitle: string | null;
}

/** Books saved before every author was kept don't wait for their day. */
const lacksAuthors = ({ mediaType, creator, authors }: Title) =>
  mediaType === "BOOK" && Boolean(creator) && authors.length === 0;

/** A book's authors and subtitle, which is on few books. At least the author it's filed under, so that it's asked about once. */
const bookNames = (title: Title, found: LookedUpDetails, earlier?: BookNames): BookNames => ({
  authors: [earlier?.authors, found.authors, [title.creator ?? ""]].find((names) => names?.length) ?? [],
  subtitle: earlier?.subtitle ?? found.subtitle ?? null,
});

type LookedUpDetails = FillableDetails & Partial<BookNames> & { publication?: Publication; screen?: ScreenDetails };

/** Where to look, in order: the title's own provider, then whatever else knows it. */
function lookupsFor(title: Title): (() => Promise<LookedUpDetails | null>)[] {
  const mediaType = title.mediaType as MediaType;
  const ownProvider = () => lookupMediaDetails({ ...title, mediaType });
  if (mediaType === "GAME") {
    const igdb = () => findGameDetails({ ...title, releaseDate: title.releaseDate?.toISOString() ?? null });
    // RAWG describes versions sold together as one, and what was left out of that for one version stays out.
    // A game stored from IGDB is looked up by its id, since its title could lead to another region's release.
    const canMatchByTitle = title.source === "RAWG" && !isVersionId(title.externalId);
    return isIgdbConfigured() && canMatchByTitle ? [ownProvider, igdb] : [ownProvider];
  }
  const isbn = findIsbn(title);
  // A manga is a whole series, and an ISBN names one volume of it.
  if (!isbn || (mediaType !== "BOOK" && mediaType !== "COMIC")) return [ownProvider];

  const verseDb = async () => {
    const issues = await lookupVerseDbCode("isbn", isbn);
    return issues.length === 1 ? (issues[0] ?? null) : null;
  };
  const bookProviders = () => lookupIsbn(isbn);
  return mediaType === "COMIC" ? [ownProvider, verseDb, bookProviders] : [ownProvider, bookProviders];
}

interface FoundDetails {
  details: Partial<FillableDetails>;
  publication: Publication;
  screen?: ScreenDetails;
  names?: BookNames;
}

async function findMissing(title: Title, now: Date): Promise<FoundDetails> {
  const known = detailsOf(title);
  let found: Partial<FillableDetails> = {};
  let publication: Publication = {};
  let screen: ScreenDetails | undefined;
  let names: BookNames | undefined;
  const wantsPublication = needsPublication(title, now);
  for (const lookUp of lookupsFor(title)) {
    const current = { ...known, ...found };
    const wantsNames = lacksAuthors(title) && !names?.subtitle;
    if (!hasBlanks(current) && !(wantsPublication && Object.keys(publication).length === 0) && !wantsNames) break;
    try {
      const result = await lookUp();
      if (!result) continue;
      const overview = toPlot(result.overview, title.mediaType);
      found = { ...found, ...fillBlanks(current, { ...result, overview }) };
      if (wantsPublication) publication = fillPublication(publication, result.publication);
      if (needsScreenDetails(title, now)) screen = result.screen;
      if (wantsNames) names = bookNames(title, result, names);
    } catch (error) {
      // Nobody else knows a TMDB title, and a failure tells the batch it's in that TMDB may be down.
      if (error instanceof VerseDbLimitError || isOnTmdb(title)) throw error;
      console.warn(`Couldn't look up missing details for ${title.source} ${title.externalId}`, error);
    }
  }
  return { details: found, publication, screen, names };
}

/** Returns whether anything was found. */
async function fillTitle(title: Title, now: Date): Promise<boolean> {
  const { details, publication, screen, names } = await findMissing(title, now);
  const { releaseDate, ...found } = details;
  const { publisher, ...published } = publicationData(publication);
  const hasPublication = Object.keys(publication).length > 0;
  if (!releaseDate && Object.keys(found).length === 0 && !hasPublication && !screen && !names) return false;

  const data = { ...found, ...names, ...screenData(screen), ...(releaseDate && { releaseDate: new Date(releaseDate) }) };
  // updatedAt says how old the title's own details are, and those haven't been replaced.
  await prisma.mediaItem.updateMany({ where: { id: title.id }, data: { ...data, updatedAt: title.updatedAt } });
  if (hasPublication) {
    await prisma.comicDetail.update({
      where: { mediaItemId: title.id },
      data: { ...published, publisher: title.comic?.publisher ?? publisher },
    });
  }
  return true;
}

function findTitles(): Promise<Title[]> {
  return prisma.mediaItem.findMany({
    // An item added by hand has only what its owner typed, and a scanned barcode could match another title.
    where: { source: { not: "MANUAL" }, progress: { some: {} } },
    include: titleInclude,
    orderBy: { createdAt: "desc" },
  });
}

const isDue = (title: Title, now: Date) =>
  needsPublication(title, now) ||
  needsScreenDetails(title, now) ||
  lacksAuthors(title) ||
  (isIncomplete(title) && isDueToday(title.createdAt, now));

/** Games, books, comics and manga, whose providers allow far fewer requests than TMDB. */
async function fillOneByOne(titles: Title[], now: Date, stopAt: number): Promise<MissingDetailsSummary> {
  const summary: MissingDetailsSummary = { checked: 0, updated: 0 };
  let isVerseDbUsedUp = false;
  for (const title of titles) {
    if (Date.now() >= stopAt) break;
    if (isVerseDbUsedUp && VERSEDB_TYPES.includes(title.mediaType)) continue;
    try {
      if (await fillTitle(title, now)) summary.updated += 1;
      summary.checked += 1;
    } catch (error) {
      if (!(error instanceof VerseDbLimitError)) throw error;
      console.warn("VerseDB's limit is used up, so the remaining comics and manga were skipped", error);
      isVerseDbUsedUp = true;
    }
    await new Promise((resolve) => setTimeout(resolve, TITLE_INTERVAL_MS));
  }
  return summary;
}

/** Fills blank details of the titles someone owns or wants. Only what a growing manga series says of its volumes replaces a value that's there. */
export async function fillMissingDetails(now = new Date()): Promise<MissingDetailsSummary> {
  const stopAt = Date.now() + TIME_LIMIT_MS;
  const due = (await findTitles()).filter((title) => isDue(title, now));

  // First, because hundreds take about a minute this way, where one of the others can take seconds.
  const screens = await askTmdbInBatches(due.filter(isOnTmdb), (title) => fillTitle(title, now), stopAt);
  const others = await fillOneByOne(due.filter((title) => !isOnTmdb(title)), now, stopAt);
  return {
    checked: screens.length + others.checked,
    updated: screens.filter(Boolean).length + others.updated,
  };
}

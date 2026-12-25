import type { Prisma } from "@prisma/client";
import { type FillableDetails, fillBlanks, hasBlanks } from "@/lib/blank-details";
import { lookupMediaDetails } from "@/lib/external-apis";
import { lookupIsbn } from "@/lib/external-apis/openlibrary";
import { VerseDbLimitError, lookupVerseDbCode } from "@/lib/external-apis/versedb";
import { isIsbn } from "@/lib/isbn";
import { prisma } from "@/lib/prisma";
import type { MediaType, UnifiedSearchResult } from "@/types/media";

const DAY_MS = 24 * 60 * 60 * 1000;
// A provider that has nothing today rarely has it tomorrow.
const DAILY_TRIES = 3;
const RETRY_EVERY_DAYS = 30;
// VerseDB allows 300 requests an hour, shared with searches, and a comic takes up to two.
const MAX_TITLES = 60;
const TITLE_INTERVAL_MS = 1000;

const titleInclude = {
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

/** The ISBN stored with a title, or scanned on a copy of it. */
function findIsbn({ isbn, progress }: Title): string | null {
  const scanned = progress.flatMap(({ copies }) => copies.map(({ barcode }) => barcode));
  return [isbn, ...scanned].find((code) => code && isIsbn(code)) ?? null;
}

/** Where to look, in order: the title's own provider, then whatever else knows its ISBN. */
function lookupsFor(title: Title): (() => Promise<UnifiedSearchResult | null>)[] {
  const mediaType = title.mediaType as MediaType;
  const ownProvider = () => lookupMediaDetails({ ...title, mediaType });
  const isbn = findIsbn(title);
  // A manga is a whole series, and an ISBN names one volume of it.
  if (!isbn || mediaType === "MANGA") return [ownProvider];

  const verseDb = async () => {
    const issues = await lookupVerseDbCode("isbn", isbn);
    return issues.length === 1 ? (issues[0] ?? null) : null;
  };
  const bookProviders = () => lookupIsbn(isbn);
  return mediaType === "COMIC" ? [ownProvider, verseDb, bookProviders] : [ownProvider, bookProviders];
}

async function findMissing(title: Title): Promise<Partial<FillableDetails>> {
  const known = detailsOf(title);
  let found: Partial<FillableDetails> = {};
  for (const lookUp of lookupsFor(title)) {
    const current = { ...known, ...found };
    if (!hasBlanks(current)) break;
    try {
      const result = await lookUp();
      if (result) found = { ...found, ...fillBlanks(current, result) };
    } catch (error) {
      if (error instanceof VerseDbLimitError) throw error;
      console.warn(`Couldn't look up missing details for ${title.source} ${title.externalId}`, error);
    }
  }
  return found;
}

/** Fills blank details of the books, comics and manga someone owns or wants. Never changes a value that's there. */
export async function fillMissingDetails(now = new Date()): Promise<MissingDetailsSummary> {
  const titles = await prisma.mediaItem.findMany({
    where: { mediaType: { in: ["BOOK", "COMIC", "MANGA"] }, progress: { some: {} } },
    include: titleInclude,
    orderBy: { createdAt: "desc" },
  });
  const due = titles.filter((title) => hasBlanks(detailsOf(title)) && isDueToday(title.createdAt, now));

  const summary: MissingDetailsSummary = { checked: 0, updated: 0 };
  for (const title of due.slice(0, MAX_TITLES)) {
    const { releaseDate, ...found } = await findMissing(title);
    summary.checked += 1;
    if (releaseDate || Object.keys(found).length > 0) {
      const data = { ...found, ...(releaseDate && { releaseDate: new Date(releaseDate) }) };
      // updatedAt says how old the title's own details are, and those haven't been replaced.
      await prisma.mediaItem.updateMany({ where: { id: title.id }, data: { ...data, updatedAt: title.updatedAt } });
      summary.updated += 1;
    }
    await new Promise((resolve) => setTimeout(resolve, TITLE_INTERVAL_MS));
  }
  return summary;
}

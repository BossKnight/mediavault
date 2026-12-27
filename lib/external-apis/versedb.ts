import type { ComicVariant, UnifiedSearchResult } from "@/types/media";
import { comparableTitle } from "@/lib/comparable-title";
import { comicFormat, mangaFormat } from "@/lib/known-format";
import { isVerseDbImage } from "@/lib/versedb-image";
import { requestTimeout } from "./request-timeout";
import type {
  VerseDbBarcodeMatch,
  VerseDbIssue,
  VerseDbIssueDetails,
  VerseDbPublisher,
  VerseDbSeries,
  VerseDbVariant,
} from "./types";
import {
  normalizeVerseDbDetails,
  normalizeVerseDbIssue,
  normalizeVerseDbMatch,
  normalizeVerseDbSeries,
  normalizeVerseDbSeriesDetails,
  normalizeVerseDbVariant,
  normalizeVerseDbVolume,
  parseComicQuery,
  pickIssues,
  sortByTitle,
} from "./versedb-normalize";

export const VERSEDB_BASE_URL = "https://versedb.com/api/v1";
// The issue asked for can rank below many foreign editions, so pickIssues
// needs plenty to pick from.
const SEARCH_LIMIT = "50";
const SERIES_LIMIT = "20";
const HOUR_SECONDS = 60 * 60;
const VOLUMES_PER_PAGE = 100;
const MAX_VOLUME_PAGES = 5;
const VARIANT_LIMIT = 100;

class VerseDbApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "VerseDbApiError";
  }
}

/** VerseDB refused the request because the app's key used up its allowance. */
export class VerseDbLimitError extends Error {
  // Null when VerseDB didn't say.
  constructor(public retryAfterSeconds: number | null = null) {
    super("VerseDB's request limit is used up");
    this.name = "VerseDbLimitError";
  }
}

/** Rounds up, because trying again a moment too early would only be refused again. */
function describeWait(seconds: number): string {
  const isHours = seconds > HOUR_SECONDS;
  const count = Math.max(1, Math.ceil(seconds / (isHours ? HOUR_SECONDS : 60)));
  const unit = isHours ? "hour" : "minute";
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

/** What to tell the user. It names no period, because VerseDB has an hourly and a daily limit and doesn't say which was reached. */
export function verseDbLimitMessage({ retryAfterSeconds }: VerseDbLimitError): string {
  const wait = retryAfterSeconds === null ? "a while" : `about ${describeWait(retryAfterSeconds)}`;
  return `Comic and manga lookups have reached VerseDB's limit. Wait ${wait}, then try again.`;
}

/** A missing header reads as 0 and a date as NaN. Neither is a wait worth showing. */
function readRetryAfter(response: Response): number | null {
  const seconds = Number(response.headers.get("Retry-After"));
  return seconds > 0 ? seconds : null;
}

async function fetchVerseDb(url: URL, init: RequestInit): Promise<Response> {
  const apiKey = process.env.VERSEDB_API_KEY;
  if (!apiKey) {
    throw new Error("VERSEDB_API_KEY is not configured");
  }
  const response = await fetch(url, {
    ...init,
    signal: requestTimeout(),
    headers: { Accept: "application/json", Authorization: `Bearer ${apiKey}` },
  });
  if (response.status === 429) throw new VerseDbLimitError(readRetryAfter(response));
  return response;
}

async function searchIssues(text: string): Promise<VerseDbIssue[]> {
  const url = new URL(`${VERSEDB_BASE_URL}/issues`);
  url.searchParams.set("q", text);
  url.searchParams.set("include", "series");
  url.searchParams.set("limit", SEARCH_LIMIT);

  const response = await fetchVerseDb(url, { next: { revalidate: 60 * 60 } });
  if (!response.ok) {
    throw new VerseDbApiError(`VerseDB search failed with status ${response.status}`, response.status);
  }
  const { data } = (await response.json()) as { data: VerseDbIssue[] };
  return data.filter((issue) => !issue.is_nsfw);
}

/** Searches VerseDB for comics by series and issue ("Saga 1") or by title. */
export async function searchVerseDb(query: string): Promise<UnifiedSearchResult[]> {
  const numbered = parseComicQuery(query);
  if (numbered) {
    // VerseDB only matches issue numbers written with a "#".
    const issues = pickIssues(await searchIssues(`${numbered.series} #${numbered.issueNumber}`), numbered);
    if (issues.length > 0) return issues.map(normalizeVerseDbIssue);
  }
  // No number, or one that belongs to the title, as in "Spider-Man 2099".
  return sortByTitle(await searchIssues(query), query).map(normalizeVerseDbIssue);
}

/** A publisher's logo, which is worth having but not worth failing over. */
async function findPublisherLogo(publisher: VerseDbPublisher | null | undefined): Promise<string | null> {
  if (!publisher?.id) return null;
  try {
    const url = new URL(`${VERSEDB_BASE_URL}/publishers/${publisher.id}`);
    const found = await fetchVerseDbData<{ logo_url?: string | null }>(url, 24 * HOUR_SECONDS);
    const logoUrl = found?.logo_url;
    return logoUrl && isVerseDbImage(logoUrl) ? logoUrl : null;
  } catch (error) {
    console.warn(`Couldn't find the logo of VerseDB publisher ${publisher.id}`, error);
    return null;
  }
}

async function withPublisherLogo(
  title: UnifiedSearchResult,
  publisher: VerseDbPublisher | null | undefined,
): Promise<UnifiedSearchResult> {
  const publisherLogoUrl = await findPublisherLogo(publisher);
  return { ...title, publication: { ...title.publication, publisherLogoUrl } };
}

/** The other covers an issue was sold with. Without them, a variant's name can still be typed. */
async function listVariants(issueId: string): Promise<ComicVariant[]> {
  try {
    const url = new URL(`${VERSEDB_BASE_URL}/issues/${encodeURIComponent(issueId)}/variants`);
    url.searchParams.set("limit", String(VARIANT_LIMIT));
    const variants = (await fetchVerseDbData<VerseDbVariant[]>(url, 24 * HOUR_SECONDS)) ?? [];
    return variants.filter((variant) => !variant.is_nsfw).flatMap((variant) => normalizeVerseDbVariant(variant) ?? []);
  } catch (error) {
    console.warn(`Couldn't list the variants of VerseDB issue ${issueId}`, error);
    return [];
  }
}

/**
 * Fetches one issue with its key facts, creators and variant covers. Returns null when
 * VerseDB has no such issue; throws when it can't be reached.
 */
export async function getVerseDbIssue(id: string): Promise<UnifiedSearchResult | null> {
  const url = new URL(`${VERSEDB_BASE_URL}/issues/${encodeURIComponent(id)}`);
  const response = await fetchVerseDb(url, { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new VerseDbApiError(`VerseDB details failed with status ${response.status}`, response.status);
  }
  const { data } = (await response.json()) as { data: VerseDbIssueDetails };
  const [issue, variants] = await Promise.all([
    withPublisherLogo(normalizeVerseDbDetails(data), data.publisher),
    listVariants(id),
  ]);
  return { ...issue, variants };
}

type SeriesResult = VerseDbSeries & { id: number };

/** One endpoint's answer, or null when VerseDB has nothing there. */
export async function fetchVerseDbData<Data>(url: URL, cacheSeconds: number): Promise<Data | null> {
  const response = await fetchVerseDb(url, { next: { revalidate: cacheSeconds } });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new VerseDbApiError(`VerseDB request failed with status ${response.status}`, response.status);
  }
  return ((await response.json()) as { data: Data }).data;
}

async function searchSeries(query: string, medium: string): Promise<SeriesResult[]> {
  const url = new URL(`${VERSEDB_BASE_URL}/series`);
  url.searchParams.set("q", query);
  url.searchParams.set("medium", medium);
  // English editions only; each language is a series of its own.
  url.searchParams.set("languages", "en");
  url.searchParams.set("limit", SERIES_LIMIT);
  return (await fetchVerseDbData<SeriesResult[]>(url, HOUR_SECONDS)) ?? [];
}

/**
 * Searches VerseDB for manga series. Korean and Chinese series are shelved with
 * manga but filed apart, and VerseDB takes one kind at a time, so they're only
 * looked for when no manga has the title. An adult series only shows
 * when nothing ordinary has the title that was typed.
 */
export async function searchVerseDbManga(query: string): Promise<UnifiedSearchResult[]> {
  const wanted = comparableTitle(query);
  const isWanted = ({ name }: SeriesResult) => comparableTitle(name) === wanted;
  const mentionsQuery = ({ name }: SeriesResult) => comparableTitle(name).includes(wanted);

  let found = await searchSeries(query, "manga");
  if (!found.some(mentionsQuery)) {
    const others = await Promise.all(["manhwa", "manhua"].map((medium) => searchSeries(query, medium)));
    found = [...others.flat().filter(mentionsQuery), ...found];
  }

  const ordinary = found.filter((series) => !series.is_nsfw);
  const adult = ordinary.some(isWanted) ? [] : found.filter((series) => series.is_nsfw && isWanted(series));
  return [...ordinary.filter(isWanted), ...adult, ...ordinary.filter((series) => !isWanted(series))].map(
    normalizeVerseDbSeries,
  );
}

async function listVolumes(seriesId: string): Promise<VerseDbIssue[]> {
  const volumes: VerseDbIssue[] = [];
  for (let page = 1; page <= MAX_VOLUME_PAGES; page++) {
    const url = new URL(`${VERSEDB_BASE_URL}/series/${encodeURIComponent(seriesId)}/issues`);
    url.searchParams.set("sort", "issue_number");
    url.searchParams.set("direction", "asc");
    url.searchParams.set("limit", String(VOLUMES_PER_PAGE));
    url.searchParams.set("page", String(page));
    const found = (await fetchVerseDbData<VerseDbIssue[]>(url, HOUR_SECONDS)) ?? [];
    volumes.push(...found);
    if (found.length < VOLUMES_PER_PAGE) break;
  }
  return volumes;
}

/**
 * Fetches one manga series with its released volumes, plot and creators.
 * Answers are kept for an hour, since choosing volumes and then saving asks
 * twice. Returns null when VerseDB has no such series.
 */
export async function getVerseDbSeries(id: string): Promise<UnifiedSearchResult | null> {
  const [series, volumes] = await Promise.all([
    fetchVerseDbData<SeriesResult>(new URL(`${VERSEDB_BASE_URL}/series/${encodeURIComponent(id)}`), HOUR_SECONDS),
    listVolumes(id),
  ]);
  if (!series) return null;
  const first = volumes[0];
  const firstVolume = first
    ? await fetchVerseDbData<VerseDbIssueDetails>(new URL(`${VERSEDB_BASE_URL}/issues/${first.id}`), HOUR_SECONDS)
    : null;
  return withPublisherLogo(normalizeVerseDbSeriesDetails(series, volumes, firstVolume), series.publisher);
}

type CodeKind = "upc" | "isbn";

/** What a barcode or ISBN names: one issue, or the several that share it. */
async function fetchCode(
  kind: CodeKind,
  code: string,
): Promise<{ issue: VerseDbIssueDetails | null; variant?: VerseDbVariant; matches: VerseDbBarcodeMatch[] }> {
  const url = new URL(`${VERSEDB_BASE_URL}/lookup/${kind}/${encodeURIComponent(code)}`);
  const response = await fetchVerseDb(url, { next: { revalidate: 24 * HOUR_SECONDS } });
  if (response.status === 404) return { issue: null, matches: [] };
  if (response.status === 409) {
    const { matches } = (await response.json()) as { matches: VerseDbBarcodeMatch[] };
    return { issue: null, matches };
  }
  if (!response.ok) {
    throw new VerseDbApiError(`VerseDB barcode lookup failed with status ${response.status}`, response.status);
  }
  const { data, variants, suggested_variant_id } = (await response.json()) as {
    data: VerseDbIssueDetails;
    // The standard cover is listed too, without an id.
    variants?: VerseDbVariant[];
    suggested_variant_id?: number | null;
  };
  const variant = suggested_variant_id
    ? variants?.find(({ variant_id }) => variant_id === suggested_variant_id)
    : undefined;
  return { issue: data, variant, matches: [] };
}

/** A barcode lookup leaves out the series' format, so the series itself is asked. Not worth failing over. */
async function findSeriesFormat(
  series: VerseDbSeries | null | undefined,
  readFormat: typeof comicFormat | typeof mangaFormat,
): Promise<Pick<UnifiedSearchResult, "knownFormat">> {
  if (!series?.id) return {};
  try {
    // Every volume of a series shares this answer, so a shelf of one manga asks once.
    const found = await fetchVerseDbData<SeriesResult>(new URL(`${VERSEDB_BASE_URL}/series/${series.id}`), 24 * HOUR_SECONDS);
    const knownFormat = found?.name ? readFormat(found) : undefined;
    return knownFormat ? { knownFormat } : {};
  } catch (error) {
    console.warn(`Couldn't look up the format of VerseDB series ${series.id}`, error);
    return {};
  }
}

/**
 * Looks up a comic's barcode or ISBN. A barcode with its 5-digit add-on names
 * one issue, and often which of its covers. Without it, or on comics from before the mid-1990s, issues share
 * a code, so every match comes back for the user to choose from.
 */
export async function lookupVerseDbCode(kind: CodeKind, code: string): Promise<UnifiedSearchResult[]> {
  const { issue, variant: scanned, matches } = await fetchCode(kind, code);
  if (!issue) return matches.map(normalizeVerseDbMatch);
  const variant = scanned && normalizeVerseDbVariant(scanned);
  return [
    { ...normalizeVerseDbDetails(issue), ...(variant && { variant }), ...(await findSeriesFormat(issue.series, comicFormat)) },
  ];
}

/** Looks up a manga volume's barcode or ISBN, giving its series with the volume's number. */
export async function lookupVerseDbVolume(kind: CodeKind, code: string): Promise<UnifiedSearchResult[]> {
  const { issue, matches } = await fetchCode(kind, code);
  if (issue) {
    const volume = normalizeVerseDbVolume(issue);
    return volume ? [{ ...volume, ...(await findSeriesFormat(issue.series, mangaFormat)) }] : [];
  }
  const volumes = matches.map((match) => ({
    id: match.issue_id,
    issue_number: match.issue_number,
    cover_url: match.cover_url,
    series: {
      id: match.series_id ?? undefined,
      name: match.series_name,
      start_year: match.start_year,
      publisher_name: match.publisher_name,
    },
  }));
  return volumes.flatMap((volume) => normalizeVerseDbVolume(volume) ?? []);
}

// Pure functions that turn VerseDB payloads into UnifiedSearchResults.

import {
  MAX_VARIANT_NAME_LENGTH,
  type ComicVariant,
  type Credit,
  type KeyCategory,
  type KeyReason,
  type UnifiedSearchResult,
} from "@/types/media";
import { rankCharacters } from "@/lib/comic-characters";
import { comicFormat, mangaFormat } from "@/lib/known-format";
import { CREATOR_ROLES } from "@/lib/creator-roles";
import { languageCode, positiveInteger } from "@/lib/publication";
import { isVerseDbImage } from "@/lib/versedb-image";
import type { VerseDbBarcodeMatch, VerseDbIssue, VerseDbIssueDetails, VerseDbSeries, VerseDbVariant } from "./types";

const COLLECTED_TYPES = ["collected_edition", "graphic_novel", "graphic_novel_series"];
const ISSUE_TYPES = ["regular_series", "limited_series", "one_shot"];

/** VerseDB credits the artist of every variant cover, which can run to dozens. */
export const MAX_PER_ROLE = 4;
const MAX_GENRES = 3;

export interface ComicQuery {
  series: string;
  issueNumber: string;
  // "Saga vol 1" asks for the collection, not the single issue.
  wantsCollection: boolean;
}

/** Splits "Saga 1", "saga #1" or "Saga vol. 1" into its parts, or null when there's no number. */
export function parseComicQuery(query: string): ComicQuery | null {
  const match = query.trim().match(/^(.*\S)(?:\s+#?|#)(\d+(?:\.\d+)?)$/);
  const [, name, issueNumber] = match ?? [];
  if (!name || !issueNumber) return null;
  const series = name.replace(/[\s,]+vol(?:ume)?\.?$/i, "");
  return { series, issueNumber, wantsCollection: series !== name };
}

const comparableName = (name: string) =>
  name
    .toLowerCase()
    .replace(/^the\s+/, "")
    .replace(/[^\p{L}\p{N}]/gu, "");

/**
 * The issues with the number asked for, best match first: a search for
 * "Spawn #1" returns seven foreign editions above the original. VerseDB
 * leaves most of those without a publication type, the only hint a search
 * result gives.
 */
export function pickIssues(issues: VerseDbIssue[], query: ComicQuery): VerseDbIssue[] {
  const seriesName = comparableName(query.series);
  const wantedTypes = query.wantsCollection ? COLLECTED_TYPES : ISSUE_TYPES;
  const score = ({ series }: VerseDbIssue) => {
    const type = series?.publication_type;
    const typeScore = type ? (wantedTypes.includes(type) ? 2 : 1) : 0;
    // The name counts for more than the publication type, which VerseDB often leaves out.
    return (comparableName(series?.name ?? "") === seriesName ? 3 : 0) + typeScore;
  };
  return issues
    .filter((issue) => issue.issue_number === query.issueNumber)
    .sort((a, b) => score(b) - score(a));
}

/** 2 when the series name starts or ends with the query, 1 when it's elsewhere in the name, 0 when it isn't there. */
function titleMatch(issue: VerseDbIssue, comparableQuery: string): number {
  const name = comparableName(issue.series?.name ?? "");
  if (name.startsWith(comparableQuery) || name.endsWith(comparableQuery)) return 2;
  return name.includes(comparableQuery) ? 1 : 0;
}

/**
 * Puts series named like the query first, since VerseDB ranks a match on one
 * issue's story title just as high: "The Last Ronin" is also an Old Man Logan
 * story. Otherwise keeps VerseDB's order, with each series' issues in number
 * order.
 */
export function sortByTitle(issues: VerseDbIssue[], query: string): VerseDbIssue[] {
  const comparableQuery = comparableName(query);
  const seriesKey = ({ series }: VerseDbIssue) => `${series?.name}:${series?.start_year}`;
  const seriesOrder = [...new Set(issues.map(seriesKey))];
  return [...issues].sort(
    (a, b) =>
      titleMatch(b, comparableQuery) - titleMatch(a, comparableQuery) ||
      seriesOrder.indexOf(seriesKey(a)) - seriesOrder.indexOf(seriesKey(b)) ||
      (a.issue_number ?? "").localeCompare(b.issue_number ?? "", "en", { numeric: true }),
  );
}

/** An issue's own title, without a repeat of the volume number: "Vol. 5: The Dying City", "Volume One". */
function storyTitle(series: VerseDbSeries, name: string | null | undefined): string | null {
  const title = (name ?? "").replace(/^vol(ume|\.)?\s*[\w-]+\s*(:\s*|$)/i, "").trim();
  return title && title !== series.name ? title : null;
}

/**
 * "Saga #1", "Saga Vol. 1" for a collection, or the plain name for a book
 * that stands alone: a series' first issue and first collection are often
 * both numbered 1.
 */
export function comicTitle(series: VerseDbSeries, issueNumber: string | null, name: string | null): string {
  const type = series.publication_type ?? "";
  const standsAlone =
    type === "one_shot" ||
    (series.cached_issues_count === 1 && type !== "regular_series" && type !== "limited_series");
  if (standsAlone || !issueNumber) return series.name;
  if (!COLLECTED_TYPES.includes(type)) return `${series.name} #${issueNumber}`;

  const subtitle = storyTitle(series, name);
  const title = `${series.name} Vol. ${issueNumber}`;
  return subtitle ? `${title}: ${subtitle}` : title;
}

export function normalizeVerseDbIssue(issue: VerseDbIssue): UnifiedSearchResult {
  const series = issue.series ?? { name: issue.name?.trim() || "Untitled" };
  const issueNumber = issue.issue_number?.trim() || null;
  const knownFormat = comicFormat(series);
  return {
    source: "VERSEDB",
    externalId: String(issue.id),
    mediaType: "COMIC",
    title: comicTitle(series, issueNumber, issue.name ?? null),
    releaseDate: issue.release_date || issue.cover_date || null,
    coverUrl: issue.cover_url || null,
    overview: null,
    genres: [],
    creator: null,
    comic: {
      seriesName: series.name,
      seriesStartYear: series.start_year ?? null,
      issueNumber,
      publisher: series.publisher_name ?? null,
    },
    isGraphicNovel: COLLECTED_TYPES.includes(series.publication_type ?? ""),
    ...(knownFormat && { knownFormat }),
  };
}

/** One of several issues sharing a barcode. Barcode matches don't say what kind of series it is. */
export function normalizeVerseDbMatch(match: VerseDbBarcodeMatch): UnifiedSearchResult {
  return normalizeVerseDbIssue({
    id: match.issue_id,
    issue_number: match.issue_number,
    release_date: match.release_date,
    cover_url: match.cover_url,
    series: {
      name: match.series_name,
      start_year: match.start_year,
      publisher_name: match.publisher_name,
    },
  });
}

/** VerseDB files every key fact under "appearance" or "story"; the kind is in its wording. */
export function keyCategory(description: string): KeyCategory {
  // Only what comes before the name counts: "First appearance of Death".
  const kind = description.toLowerCase().split(/\s(?:of|by)\s/)[0] ?? "";
  if (/\bcameo\b/.test(kind)) return "CAMEO";
  if (/^first\b.*\bappearance\b/.test(kind)) return "FIRST_APPEARANCE";
  if (/\bdeath\b/.test(kind)) return "DEATH";
  if (/\borigin\b/.test(kind)) return "ORIGIN";
  if (/\bcover\b/.test(kind)) return "ICONIC_COVER";
  return "OTHER";
}

/**
 * Key facts, with the issue's best-known characters first. VerseDB lists the
 * facts in no useful order, but lists an issue's established characters
 * before the minor ones.
 */
function normalizeKeyReasons(issue: VerseDbIssueDetails): KeyReason[] {
  const characters = (issue.characters ?? []).map(({ name }) => name);
  const rank = (description: string) => {
    const index = characters.findIndex((name) => description.endsWith(` ${name}`));
    return index === -1 ? characters.length : index;
  };
  const descriptions = new Set((issue.key_issue_reasons ?? []).map(({ name }) => name.trim()).filter(Boolean));
  return [...descriptions]
    .sort((a, b) => rank(a) - rank(b))
    .map((description) => ({ category: keyCategory(description), description }));
}

/** Each creator once, with every job they did on the issue. */
function normalizeCreators(creators: VerseDbIssueDetails["creators"] = []): Credit[] {
  const rolesByName = new Map<string, string[]>();
  for (const role of CREATOR_ROLES) {
    const names = creators.filter((creator) => creator.role === role).map(({ name }) => name);
    for (const name of [...new Set(names)].slice(0, MAX_PER_ROLE)) {
      rolesByName.set(name, [...(rolesByName.get(name) ?? []), role]);
    }
  }
  return [...rolesByName].map(([name, roles]) => ({ name, role: roles.join(", ") }));
}

/**
 * VerseDB tags a long series with every genre it ever touched, in no order:
 * Batman has 13, starting with Crime and War. Its broadest genres have the
 * lowest ids, Superhero being 1.
 */
const mainGenres = (genres: VerseDbSeries["genres"] = []) =>
  [...genres].sort((a, b) => a.id - b.id).slice(0, MAX_GENRES).map(({ name }) => name);

/** One issue's full details, normalized like a search result. */
export function normalizeVerseDbDetails(issue: VerseDbIssueDetails): UnifiedSearchResult {
  const result = normalizeVerseDbIssue({
    ...issue,
    series: issue.series && {
      ...issue.series,
      publisher_name: issue.publisher?.name ?? issue.series.publisher_name,
    },
  });
  const creators = normalizeCreators(issue.creators);
  const writers = creators.filter(({ role }) => role && /^(Writer|Scripter)\b/.test(role));
  return {
    ...result,
    overview: issue.solicitation?.trim() || null,
    genres: mainGenres(issue.series?.genres),
    creator: writers.map(({ name }) => name).join(", ") || null,
    isbn: issue.isbn || null,
    keyReasons: normalizeKeyReasons(issue),
    creators,
    ...(issue.collects?.length && { collectedIds: issue.collects.map(({ id }) => String(id)) }),
    publication: {
      characters: rankCharacters((issue.characters ?? []).map(({ name }) => name), [
        result.title,
        issue.name,
        issue.solicitation,
      ]),
      storyTitle: issue.series ? storyTitle(issue.series, issue.name) : null,
      imprint: issue.series?.imprint?.name ?? null,
      coverDate: issue.cover_date || null,
      pageCount: positiveInteger(issue.page_count),
      language: languageCode(issue.series?.language),
      minAge: positiveInteger(issue.min_age ?? issue.series?.min_age),
    },
  };
}

/** Null when VerseDB doesn't name it, since a copy is told apart by the name. */
export function normalizeVerseDbVariant({ variant_name, cover_url }: VerseDbVariant): ComicVariant | null {
  const name = variant_name?.trim().slice(0, MAX_VARIANT_NAME_LENGTH);
  if (!name) return null;
  // Barcode lookups give a smaller picture than the issue's own list.
  const coverUrl = cover_url?.replace(/-cover_(?:sm|md)\./, "-cover_lg.");
  return { name, coverUrl: coverUrl && isVerseDbImage(coverUrl) ? coverUrl : null };
}

/** "12" is volume 12. Special numbers, such as "10.5", aren't volumes the app can list. */
function volumeNumber(issueNumber: string | null | undefined): number | null {
  const number = issueNumber?.trim() ?? "";
  return /^\d{1,3}$/.test(number) ? Number(number) : null;
}

/** A manga series, which is one title in the app however many volumes it has. */
export function normalizeVerseDbSeries(series: VerseDbSeries & { id: number }): UnifiedSearchResult {
  const startYear = series.start_year ?? null;
  const knownFormat = mangaFormat(series);
  return {
    source: "VERSEDB",
    externalId: String(series.id),
    mediaType: "MANGA",
    title: series.name,
    releaseDate: startYear ? `${startYear}-01-01` : null,
    coverUrl: series.cover_url || null,
    overview: null,
    genres: mainGenres(series.genres),
    creator: null,
    comic: {
      seriesName: series.name,
      seriesStartYear: startYear,
      issueNumber: null,
      publisher: series.publisher?.name ?? series.publisher_name ?? null,
    },
    ...(series.cached_issues_count ? { volumeCount: series.cached_issues_count } : {}),
    ...(series.is_nsfw ? { isAdult: true } : {}),
    ...(knownFormat && { knownFormat }),
  };
}

/** The series a volume belongs to, and which volume it is. Null when VerseDB doesn't name the series. */
export function normalizeVerseDbVolume(volume: VerseDbIssueDetails): UnifiedSearchResult | null {
  const { series } = volume;
  if (!series?.id) return null;
  const number = volumeNumber(volume.issue_number);
  return {
    ...normalizeVerseDbSeries({
      ...series,
      id: series.id,
      publisher: volume.publisher ?? series.publisher,
      // Barcode lookups give this count as text, and the volume number matters more.
      cached_issues_count: null,
    }),
    coverUrl: volume.cover_url || null,
    ...(number === null ? {} : { volumeNumber: number }),
  };
}

/**
 * A series with its released volumes. The creators come from its first volume,
 * since a series lists everyone who ever worked on it.
 */
export function normalizeVerseDbSeriesDetails(
  series: VerseDbSeries & { id: number },
  volumes: VerseDbIssue[],
  firstVolume: VerseDbIssueDetails | null,
): UnifiedSearchResult {
  const first = firstVolume && normalizeVerseDbDetails(firstVolume);
  const result = normalizeVerseDbSeries(series);
  const releasedVolumes = volumes.filter((volume) => !volume.is_unreleased);
  const released = [...new Set(releasedVolumes.flatMap((volume) => volumeNumber(volume.issue_number) ?? []))];
  const dates = releasedVolumes.flatMap(({ release_date }) => release_date || []).sort();
  return {
    ...result,
    coverUrl: result.coverUrl ?? first?.coverUrl ?? null,
    // The first volume's plot stands in for a series nobody has described.
    overview: series.publisher_description?.trim() || (first?.overview ?? null),
    creator: first?.creator ?? null,
    creators: first?.creators ?? [],
    volumes: released.sort((a, b) => a - b),
    publication: {
      language: languageCode(series.language),
      minAge: positiveInteger(series.min_age),
      seriesStatus: series.status?.trim() || null,
      volumeCount: positiveInteger(released.length),
      firstVolumeDate: dates[0] ?? null,
      latestVolumeDate: dates.at(-1) ?? null,
      characters: first?.publication?.characters ?? [],
      imprint: series.imprint?.name ?? null,
    },
  };
}

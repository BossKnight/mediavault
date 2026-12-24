import type { UnifiedSearchResult } from "@/types/media";
import type { VerseDbBarcodeMatch, VerseDbIssue, VerseDbIssueDetails } from "./types";
import {
  normalizeVerseDbDetails,
  normalizeVerseDbIssue,
  normalizeVerseDbMatch,
  parseComicQuery,
  pickIssues,
  sortWithinSeries,
} from "./versedb-normalize";

const VERSEDB_BASE_URL = "https://versedb.com/api/v1";
// The issue asked for can rank below many foreign editions, so pickIssues
// needs plenty to pick from.
const SEARCH_LIMIT = "50";

export const VERSEDB_LIMIT_MESSAGE =
  "Comic lookups have reached VerseDB's hourly limit. Wait a while, then try again.";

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
  constructor() {
    super("VerseDB's request limit is used up");
    this.name = "VerseDbLimitError";
  }
}

async function fetchVerseDb(url: URL, init: RequestInit): Promise<Response> {
  const apiKey = process.env.VERSEDB_API_KEY;
  if (!apiKey) {
    throw new Error("VERSEDB_API_KEY is not configured");
  }
  const response = await fetch(url, {
    ...init,
    headers: { Accept: "application/json", Authorization: `Bearer ${apiKey}` },
  });
  if (response.status === 429) throw new VerseDbLimitError();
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
  return sortWithinSeries(await searchIssues(query)).map(normalizeVerseDbIssue);
}

/**
 * Fetches one issue with its key facts and creators. Returns null when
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
  return normalizeVerseDbDetails(data);
}

/**
 * Looks up a comic's barcode or ISBN. A barcode with its 5-digit add-on names
 * one issue. Without it, or on comics from before the mid-1990s, issues share
 * a code, so every match comes back for the user to choose from.
 */
export async function lookupVerseDbCode(kind: "upc" | "isbn", code: string): Promise<UnifiedSearchResult[]> {
  const url = new URL(`${VERSEDB_BASE_URL}/lookup/${kind}/${encodeURIComponent(code)}`);
  const response = await fetchVerseDb(url, { next: { revalidate: 24 * 60 * 60 } });
  if (response.status === 404) return [];
  if (response.status === 409) {
    const { matches } = (await response.json()) as { matches: VerseDbBarcodeMatch[] };
    return matches.map(normalizeVerseDbMatch);
  }
  if (!response.ok) {
    throw new VerseDbApiError(`VerseDB barcode lookup failed with status ${response.status}`, response.status);
  }
  const { data } = (await response.json()) as { data: VerseDbIssueDetails };
  return [normalizeVerseDbDetails(data)];
}

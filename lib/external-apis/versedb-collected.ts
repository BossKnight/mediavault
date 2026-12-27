import { rankCharacters } from "@/lib/comic-characters";
import { groupByRole } from "@/lib/creator-roles";
import type { Credit, UnifiedSearchResult } from "@/types/media";
import type { VerseDbIssueDetails } from "./types";
import { VERSEDB_BASE_URL, fetchVerseDbData } from "./versedb";
import { MAX_PER_ROLE, normalizeVerseDbDetails } from "./versedb-normalize";

// An issue printed years ago hardly changes, and a compendium collects dozens.
const CACHE_SECONDS = 30 * 24 * 60 * 60;
const REQUESTS_AT_ONCE = 5;

/** The jobs a collection is often credited without, though its issues name who did them. */
const FILLED_JOBS = ["Writer", "Penciller", "Inker", "Colorist", "Letterer"];

async function fetchIssues(ids: string[]): Promise<UnifiedSearchResult[]> {
  const issues: UnifiedSearchResult[] = [];
  for (let start = 0; start < ids.length; start += REQUESTS_AT_ONCE) {
    const batch = ids.slice(start, start + REQUESTS_AT_ONCE).map(async (id) => {
      const url = new URL(`${VERSEDB_BASE_URL}/issues/${encodeURIComponent(id)}`);
      return fetchVerseDbData<VerseDbIssueDetails>(url, CACHE_SECONDS);
    });
    issues.push(...(await Promise.all(batch)).flatMap((issue) => (issue ? [normalizeVerseDbDetails(issue)] : [])));
  }
  return issues;
}

/** Whoever did a job on the most issues, for each job the collection doesn't credit. */
function missingCreators(known: Credit[], issues: UnifiedSearchResult[]): Credit[] {
  const credited = new Set(groupByRole(known, []).map(({ role }) => role));
  return FILLED_JOBS.filter((job) => !credited.has(job)).flatMap((job) => {
    const counts = new Map<string, number>();
    for (const { creators = [] } of issues) {
      const names = groupByRole(creators, []).find(({ role }) => role === job)?.names ?? [];
      for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts]
      .sort(([, a], [, b]) => b - a)
      .slice(0, MAX_PER_ROLE)
      .map(([name]) => ({ name, role: job }));
  });
}

/** Each person once, with all their jobs. */
function mergeCredits(credits: Credit[]): Credit[] {
  const jobsByName = new Map<string, string[]>();
  for (const { name, role } of credits) jobsByName.set(name, [...(jobsByName.get(name) ?? []), ...(role ? [role] : [])]);
  return [...jobsByName].map(([name, jobs]) => ({ name, role: jobs.join(", ") || null }));
}

/**
 * A title with its people read in full: a collection's main characters and missing
 * creators come from the issues it collects, at one request each. The imprint is
 * empty rather than null afterwards, which says that this has been done.
 */
export async function withCollectedPeople(title: UnifiedSearchResult): Promise<UnifiedSearchResult> {
  const { publication, creators = [], collectedIds = [] } = title;
  const issues = await fetchIssues(collectedIds);
  const charactersByIssue = issues.map((issue) => issue.publication?.characters ?? []);
  return {
    ...title,
    creators: mergeCredits([...creators, ...missingCreators(creators, issues)]),
    publication: {
      ...publication,
      characters:
        issues.length > 0
          ? rankCharacters(publication?.characters ?? [], [title.title, title.overview], charactersByIssue)
          : publication?.characters,
      imprint: publication?.imprint ?? "",
    },
  };
}

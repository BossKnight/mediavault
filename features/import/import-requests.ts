import { apiErrorMessage } from "@/lib/session-expired";
import { mergeVolumes, type CopyFields } from "@/lib/copies";
import { ownedVolumes } from "@/lib/volumes";
import type { CatalogEntry, MediaType, UnifiedSearchResult } from "@/types/media";

/** A failure the rest of the import would run into too, such as an expired session. */
export class ImportStoppedError extends Error {}

export type SaveOutcome = "added" | "copy-added" | "volumes-added" | "moved" | "already-there";

async function request(url: string, failure: string, init?: { method: string; body: unknown }) {
  const response = await fetch(url, init && {
    method: init.method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(init.body),
  }).catch(() => {
    throw new ImportStoppedError("The connection dropped. Check it, then continue.");
  });
  const data: unknown = await response.json().catch(() => null);
  const error = response.ok ? null : apiErrorMessage(response, data, failure);
  if (error && (response.status === 401 || response.status === 429)) throw new ImportStoppedError(error);
  return { status: response.status, data, error };
}

export async function searchTitles(query: string, mediaType: MediaType): Promise<UnifiedSearchResult[]> {
  const params = new URLSearchParams({ q: query, type: mediaType.toLowerCase() });
  const { data, error } = await request(`/api/search?${params}`, "Couldn't search for this title.");
  if (error) throw new Error(error);
  return (data as { results: UnifiedSearchResult[] }).results;
}

const copyKey = ({ format, edition, seasons, completeSeries }: CopyFields) =>
  JSON.stringify([format?.toLowerCase(), edition?.toLowerCase(), seasons, completeSeries]);

/** Copies not in `existing`, each once: overlapping shelf photos list the same disc twice. */
export function newCopies(copies: CopyFields[], existing: CopyFields[] = []): CopyFields[] {
  const seen = new Set(existing.map(copyKey));
  return copies.filter((copy) => {
    const key = copyKey(copy);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** The volumes to send, as one copy for each format and edition. None when `existing` already has them all. */
function newVolumeCopies(copies: CopyFields[], existing: CopyFields[] = []): CopyFields[] {
  const merged = mergeVolumes(existing, copies);
  const addsNothing =
    merged.length === existing.length &&
    merged.every((copy, index) => ownedVolumes([copy]).length === ownedVolumes(existing.slice(index, index + 1)).length);
  return addsNothing ? [] : mergeVolumes([], copies);
}

/**
 * Puts a title and its copies in the vault. Running it again changes nothing,
 * so an import that was cut short can simply be repeated.
 */
export async function saveTitle(result: UnifiedSearchResult, copies: CopyFields[]): Promise<SaveOutcome> {
  const failure = "Couldn't add this title.";
  const isManga = result.mediaType === "MANGA";
  const toAdd = isManga ? newVolumeCopies : newCopies;
  const added = await request("/api/catalog", failure, {
    method: "POST",
    body: { ...result, ownership: "OWNED", copies: toAdd(copies) },
  });
  if (!added.error) return "added";

  const existing = added.status === 409 ? (added.data as { entry: CatalogEntry | null }).entry : null;
  if (!existing) throw new Error(added.error);

  if (existing.ownership === "WISHLIST") {
    const body = { ownership: "OWNED", copies: toAdd(copies) };
    const { error } = await request(`/api/catalog/${existing.id}`, failure, { method: "PUT", body });
    if (error) throw new Error(error);
    return "moved";
  }

  const missing = toAdd(copies, existing.copies);
  if (missing.length === 0) return "already-there";
  const { error } = await request(`/api/catalog/${existing.id}/copies`, failure, {
    method: "POST",
    body: { copies: missing },
  });
  if (error) throw new Error(error);
  return isManga ? "volumes-added" : "copy-added";
}

import { apiErrorMessage } from "@/lib/session-expired";
import type { CopyFields } from "@/lib/copies";
import type { CatalogEntry, OwnershipStatus, WatchStatus } from "@/types/media";

export interface EntryChanges {
  ownership: OwnershipStatus;
  status: WatchStatus;
  rating: number | null;
  reviewNotes: string | null;
  titleOverride: string | null;
  coverUrlOverride: string | null;
  seriesOverride: string | null;
  seriesPosition: number | null;
  // Left out unless edited: saving them stores an older entry's guessed
  // seasons as fact.
  copies?: CopyFields[];
}

type EntryResult = { entry: CatalogEntry; error?: undefined } | { error: string };

/** Sends a request about one entry, turning any failure into a message to show. */
async function requestEntry(path: string, init: RequestInit, failure: string): Promise<EntryResult> {
  try {
    const response = await fetch(`/api/catalog/${path}`, init);
    const data = await response.json().catch(() => null);
    if (!response.ok) return { error: apiErrorMessage(response, data, failure) };
    return { entry: (data as { entry: CatalogEntry }).entry };
  } catch {
    return { error: `${failure} Check your connection and try again.` };
  }
}

export function saveEntry(id: string, changes: EntryChanges): Promise<EntryResult> {
  return requestEntry(
    id,
    { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(changes) },
    "Couldn't save your changes.",
  );
}

/** Fetches the title's details (cover, plot...) from its provider again. */
export function refreshEntry(id: string): Promise<EntryResult> {
  return requestEntry(`${id}/refresh`, { method: "POST" }, "Couldn't refresh the details.");
}

export async function deleteEntry(id: string): Promise<{ error?: string }> {
  const { error } = await requestEntry(id, { method: "DELETE" }, "Couldn't remove this item.");
  return { error };
}

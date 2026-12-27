import type { BookCorrections } from "@/features/catalog/book-fields";
import type { ComicCorrections } from "@/features/catalog/comic-fields";
import type { DetailCorrections } from "@/features/catalog/detail-fields";
import type { ScreenCorrections } from "@/features/catalog/screen-fields";
import { apiErrorMessage } from "@/lib/session-expired";
import type { CopyFields } from "@/lib/copies";
import type { LoadedPages } from "@/lib/list-return";
import { CATALOG_PAGE_SIZE } from "@/lib/page-size";
import type { LetterStart } from "@/lib/title-letters";
import type { BookKind, BoxChoices, CatalogEntry, CatalogPhoto, OwnershipStatus, SortNeighbors } from "@/types/media";

export interface EntryChanges
  extends Partial<DetailCorrections>,
    Partial<BookCorrections>,
    Partial<ComicCorrections>,
    Partial<ScreenCorrections> {
  ownership: OwnershipStatus;
  rating: number | null;
  reviewNotes: string | null;
  titleOverride: string | null;
  coverUrlOverride: string | null;
  seriesOverride: string | null;
  seriesPosition: number | null;
  sortTitle: string | null;
  bookKindOverride: BookKind | null;
  wantedFormat: string | null;
  // Left out unless edited: saving them stores an older entry's guessed
  // seasons as fact.
  copies?: CopyFields[];
  // Sent with copies: the stored ones the edit began with.
  startingCopyIds?: string[];
  removedImageIds: string[];
  // The boxes picked for a game, one for each platform changed.
  chosenBoxIds?: string[];
}

type Result<T> = (T & { error?: undefined }) | { error: string };
type EntryResult = Result<{ entry: CatalogEntry }>;

/** Sends a request about one entry, turning any failure into a message to show. */
export async function requestEntry<T = { entry: CatalogEntry }>(
  path: string,
  init: RequestInit,
  failure: string,
): Promise<Result<T>> {
  try {
    const response = await fetch(`/api/catalog/${path}`, init);
    const data = await response.json().catch(() => null);
    if (!response.ok) return { error: apiErrorMessage(response, data, failure) };
    return data as T & { error?: undefined };
  } catch {
    return { error: `${failure} Check your connection and try again.` };
  }
}

interface CatalogPage extends LoadedPages {
  hasLostPlace?: boolean;
}

/** Fetches one page of a list. `params` holds its filters, and the cursor to continue from. */
export async function fetchCatalogPage(params: URLSearchParams, signal?: AbortSignal): Promise<CatalogPage> {
  const response = await fetch(`/api/catalog?${params}`, { signal });
  if (!response.ok) throw new Error(`The catalog answered with status ${response.status}`);
  return (await response.json()) as CatalogPage;
}

interface MorePages extends LoadedPages {
  // The entries start from the top again, to put in place of the loaded ones rather than after them.
  isWholeList: boolean;
}

/** The next page, or at least `count` entries, after what's loaded. `params` holds the list's filters. */
export async function fetchMore(
  params: URLSearchParams,
  loaded: LoadedPages,
  count?: number,
  signal?: AbortSignal,
): Promise<MorePages> {
  const request = new URLSearchParams(params);
  if (count) request.set("limit", String(count));
  request.set("cursor", loaded.nextCursor ?? "");
  const page = await fetchCatalogPage(request, signal);
  if (!page.hasLostPlace) return { ...page, isWholeList: false };

  // The last title was deleted on another device, so there's nothing to continue from. This keeps the list's length.
  request.delete("cursor");
  request.set("limit", String(loaded.entries.length + (count ?? CATALOG_PAGE_SIZE)));
  return { ...(await fetchCatalogPage(request, signal)), isWholeList: true };
}

/** Where each letter begins in a list. `listKey` holds its filters. */
export async function fetchLetterStarts(listKey: string, signal: AbortSignal): Promise<LetterStart[]> {
  const response = await fetch(`/api/catalog/letters?${listKey}`, { signal });
  if (!response.ok) throw new Error(`The catalog answered with status ${response.status}`);
  return ((await response.json()) as { letters: LetterStart[] }).letters;
}

export function uploadPhoto(entryId: string, jpeg: Blob): Promise<Result<{ photo: CatalogPhoto }>> {
  return requestEntry<{ photo: CatalogPhoto }>(
    `${entryId}/images`,
    { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: jpeg },
    "Couldn't upload your photo.",
  );
}

export function loadBoxChoices(id: string): Promise<Result<{ choices: BoxChoices[] }>> {
  return requestEntry<{ choices: BoxChoices[] }>(`${id}/boxes`, {}, "Couldn't load the boxes.");
}

export function loadSortNeighbors(
  id: string,
  sortTitle: string,
  signal: AbortSignal,
): Promise<Result<{ neighbors: SortNeighbors }>> {
  const params = new URLSearchParams({ sortTitle });
  return requestEntry<{ neighbors: SortNeighbors }>(`${id}/neighbors?${params}`, { signal }, "Couldn't check its place.");
}

export function loadIsbnMatches(id: string, isbn: string, signal: AbortSignal): Promise<Result<{ titles: string[] }>> {
  const params = new URLSearchParams({ isbn });
  return requestEntry<{ titles: string[] }>(`${id}/isbn-matches?${params}`, { signal }, "Couldn't check the ISBN.");
}

export function saveEntry(id: string, changes: Partial<EntryChanges>): Promise<EntryResult> {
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

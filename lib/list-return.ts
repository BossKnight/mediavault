import type { CatalogEntry, OwnershipStatus, SectionFilter } from "@/types/media";

export interface LoadedPages {
  entries: CatalogEntry[];
  nextCursor: string | null;
  // Counted for the choices made; missing when there are none.
  filters?: SectionFilter[];
}

// What a list and an item's page need to tell each other. Kept in memory, not
// in the URL: a reload or a shared link starts without it, and then there is
// no list behind the page to return to.
let origin: OwnershipStatus | null = null;
let savedPages: { key: string; pages: LoadedPages } | null = null;
const outdatedLists = new Set<OwnershipStatus>();

/** Notes that an item's page is being opened from a list, so "Back" can return to the same spot in it. */
export function rememberListOrigin(list: OwnershipStatus) {
  origin = list;
}

export function readListOrigin(): OwnershipStatus | null {
  return origin;
}

/**
 * Keeps every page a list has loaded while an item's page is open. The router
 * only remembers the first, so "Back" would land short of where it left.
 * `key` names the list and its filters.
 */
export function savePages(key: string, pages: LoadedPages) {
  savedPages = { key, pages };
}

export function readSavedPages(key: string): LoadedPages | null {
  return savedPages?.key === key ? savedPages.pages : null;
}

/** The list an item's page was opened from, with its filters as `key`. */
export function readSavedList(): { key: string; pages: LoadedPages } | null {
  return savedPages;
}

/** Puts an entry's saved changes in the kept list, so moving back to it there doesn't show the old ones. */
export function updateSavedEntry(updated: CatalogEntry) {
  if (!savedPages) return;
  const { key, pages } = savedPages;
  const entries = pages.entries.map((entry) => (entry.id === updated.id ? updated : entry));
  savedPages = { key, pages: { ...pages, entries } };
}

export function clearSavedPages() {
  savedPages = null;
}

/**
 * Notes that an item changed on its own page. "Back" shows a list from the
 * router's cache, which keeps the scroll position but not the change.
 */
export function markListsOutdated() {
  outdatedLists.add("OWNED").add("WISHLIST");
}

export function isListOutdated(list: OwnershipStatus): boolean {
  return outdatedLists.has(list);
}

export function markListCurrent(list: OwnershipStatus) {
  outdatedLists.delete(list);
}

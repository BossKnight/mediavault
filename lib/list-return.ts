import type { OwnershipStatus } from "@/types/media";

// What a list and an item's page need to tell each other. Kept in memory, not
// in the URL: a reload or a shared link starts without it, and then there is
// no list behind the page to return to.
let origin: OwnershipStatus | null = null;
const outdatedLists = new Set<OwnershipStatus>();

/** Notes that an item's page is being opened from a list, so "Back" can return to the same spot in it. */
export function rememberListOrigin(list: OwnershipStatus) {
  origin = list;
}

export function readListOrigin(): OwnershipStatus | null {
  return origin;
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

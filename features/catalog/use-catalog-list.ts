import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { type CatalogFilters, useCatalogFilters } from "@/features/catalog/use-catalog-filters";
import { useCatalogPages } from "@/features/catalog/use-catalog-pages";
import {
  LIST_NAMES,
  highlightedEntryIds,
  withAddedEntry,
  type ListNotice,
} from "@/lib/added-notice";
import { isListOutdated, markListCurrent } from "@/lib/list-return";
import type { CatalogEntry, CatalogStats, OwnershipStatus, SectionFilter } from "@/types/media";

interface CatalogListOptions {
  // The list this page shows.
  ownership: OwnershipStatus;
  initialEntries: CatalogEntry[];
  initialNextCursor: string | null;
  initialFilters?: SectionFilter[];
  // Receives fresh totals after an item is added, changed or removed.
  onStatsChange: (stats: CatalogStats) => void;
}

/** Filtered to one platform, a game shows that platform's box rather than its first copy's. */
function withBoxPlatform(entry: CatalogEntry, { mediaType, choices }: CatalogFilters): CatalogEntry {
  const boxPlatform = (mediaType === "GAME" && choices.format) || undefined;
  return entry.boxPlatform === boxPlatform ? entry : { ...entry, boxPlatform };
}

/** Everything the vault and wishlist pages share apart from their layout. */
export function useCatalogList({
  ownership,
  initialEntries,
  initialNextCursor,
  initialFilters,
  onStatsChange,
}: CatalogListOptions) {
  const router = useRouter();
  const filters = useCatalogFilters(ownership);
  const pages = useCatalogPages({
    ownership,
    filters: filters.applied,
    initialEntries,
    initialNextCursor,
    initialFilters,
  });
  // Until a newly opened section loads, `pages` still holds the last one's
  // titles. Leaving them out keeps the sections from ever mixing.
  const entries = pages.entries
    .filter((entry) => entry.mediaItem.mediaType === filters.applied.mediaType)
    .map((entry) => withBoxPlatform(entry, filters.applied));
  const [selectedEntry, setSelectedEntry] = useState<CatalogEntry | null>(null);
  // The details pane starts on the first title. While the list is changing,
  // that may be one that was just moved or removed.
  const firstEntry = pages.loadingPage || pages.loadError ? null : (entries[0] ?? null);
  const shownEntry = selectedEntry ? withBoxPlatform(selectedEntry, filters.applied) : firstEntry;
  // Confirms adds (to either list) and moves between lists; the page's own
  // new entries are highlighted while it shows.
  const [notice, setNotice] = useState<ListNotice | null>(null);

  async function refreshStats() {
    try {
      const response = await fetch(`/api/catalog/stats?ownership=${ownership}`);
      if (!response.ok) return;
      onStatsChange(((await response.json()) as { stats: CatalogStats }).stats);
    } catch {
      // Totals are a secondary display: a failed refresh just leaves them
      // one action stale rather than surfacing an error of its own.
    }
  }

  async function refreshStatsThenPage() {
    // One after the other, so the page reuses the counts the first request just saved.
    await refreshStats();
    // Also replaces the router's cached page, which "Back" from an item shows.
    router.refresh();
  }

  function refresh() {
    void pages.refreshLoaded();
    void refreshStatsThenPage();
  }

  const [openedOutdated] = useState(() => isListOutdated(ownership));
  useEffect(() => {
    if (!openedOutdated) return;
    markListCurrent(ownership);
    refresh();
    // Only on opening the list; `refresh` itself is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "Add item" can also save to the other list, which this page doesn't show.
  function handleAdded(entry: CatalogEntry) {
    setNotice((current) => withAddedEntry(current, entry));
    if (entry.ownership === ownership) refresh();
  }

  function handleUpdated(entry: CatalogEntry) {
    refresh();
    // Compare with where the entry was: "Open it" (adding a title that's
    // already saved) can open an entry from the other list.
    const wasHere = shownEntry?.ownership === ownership;
    const isHere = entry.ownership === ownership;
    if (wasHere !== isHere) {
      setNotice({
        kind: "moved",
        message: `Moved “${entry.mediaItem.title}” to your ${LIST_NAMES[entry.ownership]}.`,
        elsewhere: !isHere,
        mediaType: entry.mediaItem.mediaType,
      });
    }
    setSelectedEntry(wasHere && !isHere ? null : entry);
  }

  function handleDeleted() {
    setSelectedEntry(null);
    refresh();
  }

  return {
    filters,
    pages,
    entries,
    selectedEntry,
    shownEntry,
    setSelectedEntry,
    notice,
    dismissNotice: () => setNotice(null),
    highlighted: highlightedEntryIds(notice, ownership),
    handleAdded,
    handleUpdated,
    handleDeleted,
  };
}

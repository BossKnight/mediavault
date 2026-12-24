import { useState } from "react";
import { useCatalogFilters } from "@/features/catalog/use-catalog-filters";
import { useCatalogPages } from "@/features/catalog/use-catalog-pages";
import {
  LIST_NAMES,
  highlightedEntryIds,
  withAddedEntry,
  type ListNotice,
} from "@/lib/added-notice";
import type { CatalogEntry, CatalogStats, OwnershipStatus } from "@/types/media";

interface CatalogListOptions {
  // The list this page shows.
  ownership: OwnershipStatus;
  initialEntries: CatalogEntry[];
  initialNextCursor: string | null;
  // Receives fresh totals after an item is added, changed or removed.
  onStatsChange: (stats: CatalogStats) => void;
}

/** Everything the vault and wishlist pages share apart from their layout. */
export function useCatalogList({
  ownership,
  initialEntries,
  initialNextCursor,
  onStatsChange,
}: CatalogListOptions) {
  const filters = useCatalogFilters(ownership);
  const pages = useCatalogPages({
    ownership,
    filters: filters.applied,
    initialEntries,
    initialNextCursor,
  });
  const [selectedEntry, setSelectedEntry] = useState<CatalogEntry | null>(null);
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

  function refresh() {
    void pages.reload();
    void refreshStats();
  }

  // "Add item" can also save to the other list, which this page doesn't show.
  function handleAdded(entry: CatalogEntry) {
    setNotice((current) => withAddedEntry(current, entry));
    if (entry.ownership === ownership) refresh();
  }

  function handleUpdated(entry: CatalogEntry) {
    refresh();
    // Compare with where the entry was: "Open it" (adding a title that's
    // already saved) can open an entry from the other list.
    const wasHere = selectedEntry?.ownership === ownership;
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

  return {
    filters,
    pages,
    selectedEntry,
    setSelectedEntry,
    notice,
    dismissNotice: () => setNotice(null),
    highlighted: highlightedEntryIds(notice, ownership),
    handleAdded,
    handleUpdated,
    handleDeleted: refresh,
  };
}

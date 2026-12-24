"use client";

import { useState } from "react";
import { FilterBar } from "@/features/catalog/filter-bar";
import { SectionResults } from "@/features/catalog/section-results";
import { ViewToggle } from "@/features/catalog/view-toggle";
import {
  AddItemButton,
  ItemDetailModal,
  preloadItemDetailModal,
} from "@/features/catalog/lazy-modals";
import { EmptyState } from "@/features/catalog/empty-state";
import { MediaTypeTabs } from "@/features/catalog/media-type-tabs";
import { ListNoticeBar } from "@/features/catalog/list-notice";
import { TryNext } from "@/features/catalog/try-next";
import { useCatalogList } from "@/features/catalog/use-catalog-list";
import { listNoticeMessage } from "@/lib/added-notice";
import { useLayoutPreference } from "@/lib/layout-preference";
import type {
  CatalogEntry,
  CatalogLayout,
  CatalogSort,
  CatalogStats,
  OwnershipStatus,
} from "@/types/media";

// No "rating" sort on the wishlist: nothing there has been rated yet.
const WISHLIST_SORTS: CatalogSort[] = ["recent", "title"];

interface CatalogViewProps {
  ownership: OwnershipStatus;
  initialEntries: CatalogEntry[];
  initialNextCursor: string | null;
  initialStats: CatalogStats;
  initialLayout: CatalogLayout;
}

/** The vault or wishlist, one media type's section at a time. */
export function CatalogView({
  ownership,
  initialEntries,
  initialNextCursor,
  initialStats,
  initialLayout,
}: CatalogViewProps) {
  const [stats, setStats] = useState(initialStats);
  const [layout, setLayout] = useLayoutPreference(initialLayout);
  const list = useCatalogList({
    ownership,
    initialEntries,
    initialNextCursor,
    onStatsChange: setStats,
  });
  const { filters, pages, notice } = list;
  const { mediaType, sort } = filters.applied;

  // Until a newly opened section loads, `pages` still holds the last one's
  // titles. Leaving them out keeps the sections from ever mixing.
  const entries = pages.entries.filter((entry) => entry.mediaItem.mediaType === mediaType);
  // True totals (from the stats query, not the loaded page) tell an empty
  // section apart from a search with no results.
  const hasAnyItems = stats.byMediaType[mediaType] > 0;

  const emptyState = (
    <EmptyState
      ownership={ownership}
      mediaType={mediaType}
      hasAnyEntries={hasAnyItems}
      onClearSearch={filters.clearSearch}
    />
  );

  return (
    <div
      className="flex flex-col gap-6"
      onPointerEnter={preloadItemDetailModal}
      onFocus={preloadItemDetailModal}
    >
      <MediaTypeTabs value={mediaType} counts={stats.byMediaType} onChange={filters.setMediaType} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        {hasAnyItems && (
          <FilterBar
            search={filters.search}
            onSearchChange={filters.setSearch}
            sort={sort}
            onSortChange={filters.setSort}
            sortOptions={ownership === "WISHLIST" ? WISHLIST_SORTS : undefined}
          />
        )}
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto sm:flex-nowrap sm:has-[[data-add-draft]]:flex-wrap lg:has-[[data-add-draft]]:flex-nowrap">
          {hasAnyItems && <ViewToggle value={layout} onChange={setLayout} />}
          {/* Stays mounted when a section gets its first item, so its dialog
              isn't closed on someone adding several in a row. */}
          <AddItemButton
            onAdded={list.handleAdded}
            onOpenExisting={list.setSelectedEntry}
            primaryOwnership={ownership}
            defaultMediaType={mediaType}
          />
        </div>
      </div>

      {/* Always mounted so screen readers announce changes; sr-only keeps
          it out of the layout. */}
      <p role="status" className="sr-only">
        {hasAnyItems && pages.loadingPage ? "Updating results..." : notice ? listNoticeMessage(notice) : ""}
      </p>

      {notice && (
        <ListNoticeBar
          notice={notice}
          list={ownership}
          filters={filters.applied}
          onSectionChange={filters.setMediaType}
          onDismiss={list.dismissNotice}
          onClearSearch={filters.clearSearch}
        />
      )}

      {ownership === "OWNED" && <TryNext entries={entries} onSelect={list.setSelectedEntry} />}

      {hasAnyItems ? (
        <SectionResults
          ownership={ownership}
          layout={layout}
          entries={entries}
          pages={pages}
          highlightedIds={list.highlighted}
          onSelect={list.setSelectedEntry}
          emptyState={emptyState}
        />
      ) : (
        emptyState
      )}

      <ItemDetailModal
        entry={list.selectedEntry}
        onClose={() => list.setSelectedEntry(null)}
        onUpdated={list.handleUpdated}
        onDeleted={list.handleDeleted}
      />
    </div>
  );
}

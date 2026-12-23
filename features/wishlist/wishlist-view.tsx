"use client";

import { useState } from "react";
import { FilterBar } from "@/features/catalog/filter-bar";
import { CatalogItemCard } from "@/features/catalog/catalog-item-card";
import { CatalogList } from "@/features/catalog/catalog-list";
import { ViewToggle } from "@/features/catalog/view-toggle";
import {
  AddItemButton,
  ItemDetailModal,
  preloadItemDetailModal,
} from "@/features/catalog/lazy-modals";
import { ListNoticeBar } from "@/features/catalog/list-notice";
import { useCatalogList } from "@/features/catalog/use-catalog-list";
import { listNoticeMessage } from "@/lib/added-notice";
import { useLayoutPreference } from "@/lib/layout-preference";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import type { CatalogEntry, CatalogLayout, CatalogSort } from "@/types/media";

// No "rating" sort here: nothing on the wishlist has been rated yet.
const SORTS: CatalogSort[] = ["recent", "title"];
const PRIORITY_ROW_SIZE = 6;

interface WishlistViewProps {
  initialEntries: CatalogEntry[];
  initialNextCursor: string | null;
  initialTotal: number;
  initialLayout: CatalogLayout;
}

/**
 * A trimmed version of CatalogView for the wishlist: same URL-synced,
 * server-paginated search/type/sort pattern, but no status filter or
 * recommendations strip (neither means anything before a title is owned)
 * and no visible stats panel, though `initialTotal` still tracks the
 * true unfiltered count to tell "wishlist is empty" apart from "no results
 * under the current filter."
 */
export function WishlistView({
  initialEntries,
  initialNextCursor,
  initialTotal,
  initialLayout,
}: WishlistViewProps) {
  const [total, setTotal] = useState(initialTotal);
  const [layout, setLayout] = useLayoutPreference(initialLayout);
  const list = useCatalogList({
    ownership: "WISHLIST",
    initialEntries,
    initialNextCursor,
    onStatsChange: (stats) => setTotal(stats.total),
  });
  const { filters, pages, notice } = list;
  const { applied } = filters;
  const { entries, nextCursor, loadingPage, loadingMore, loadError, loadMoreError } = pages;

  const hasAnyItems = total > 0;

  return (
    <div
      className="flex flex-col gap-8"
      onPointerEnter={preloadItemDetailModal}
      onFocus={preloadItemDetailModal}
    >
      {hasAnyItems && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <FilterBar
            search={filters.search}
            onSearchChange={filters.setSearch}
            mediaType={applied.mediaType}
            onMediaTypeChange={filters.setMediaType}
            sort={applied.sort}
            onSortChange={filters.setSort}
            sortOptions={SORTS}
          />
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:has-[[data-add-draft]]:flex-wrap lg:has-[[data-add-draft]]:flex-nowrap">
            <ViewToggle value={layout} onChange={setLayout} />
            <AddItemButton
              onAdded={list.handleAdded}
              onOpenExisting={list.setSelectedEntry}
              primaryOwnership="WISHLIST"
            />
          </div>
        </div>
      )}

      {/* Always mounted so screen readers announce changes; sr-only keeps
          it out of the layout. */}
      <p role="status" className="sr-only">
        {hasAnyItems && loadingPage
          ? "Updating results..."
          : notice
            ? listNoticeMessage(notice)
            : ""}
      </p>

      {notice && (
        <ListNoticeBar
          notice={notice}
          list="WISHLIST"
          filters={applied}
          onDismiss={list.dismissNotice}
          onClearFilters={filters.clearFilters}
        />
      )}

      {hasAnyItems && loadingPage && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader className="h-3.5 w-3.5" />
          Updating...
        </div>
      )}

      {hasAnyItems && loadError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          <span>{loadError}</span>
          <Button variant="secondary" size="sm" onClick={pages.reload}>
            Retry
          </Button>
        </div>
      )}

      {!hasAnyItems ? (
        <EmptyState
          hasAnyEntries={false}
          onClearFilters={filters.clearFilters}
          onAdded={list.handleAdded}
          onOpenExisting={list.setSelectedEntry}
        />
      ) : entries.length === 0 && !loadingPage ? (
        <EmptyState
          hasAnyEntries
          onClearFilters={filters.clearFilters}
          onAdded={list.handleAdded}
          onOpenExisting={list.setSelectedEntry}
        />
      ) : (
        <div
          // inert also blocks keyboard focus on items that are about to be
          // replaced, which pointer-events-none alone doesn't.
          inert={loadingPage || undefined}
          aria-busy={loadingPage}
          className={cn(
            "transition-opacity",
            layout === "grid" && "grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6",
            (loadingPage || loadError) && "opacity-50",
          )}
        >
          {layout === "list" ? (
            <CatalogList
              entries={entries}
              onSelect={list.setSelectedEntry}
              highlightedIds={list.highlighted}
              variant="wishlist"
            />
          ) : (
            entries.map((entry, index) => (
              <CatalogItemCard
                key={entry.id}
                entry={entry}
                onSelect={list.setSelectedEntry}
                priority={index < PRIORITY_ROW_SIZE}
                highlighted={list.highlighted.has(entry.id)}
              />
            ))
          )}
        </div>
      )}

      {hasAnyItems && nextCursor && (
        <div className="flex flex-col items-center gap-2">
          {loadMoreError && (
            <p role="alert" className="text-sm text-danger">
              {loadMoreError}
            </p>
          )}
          <Button variant="secondary" onClick={pages.loadMore} disabled={!pages.canLoadMore}>
            {loadingMore ? "Loading..." : loadMoreError ? "Try again" : "Load more"}
          </Button>
        </div>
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

interface EmptyStateProps {
  hasAnyEntries: boolean;
  onClearFilters: () => void;
  onAdded: (entry: CatalogEntry) => void;
  onOpenExisting: (entry: CatalogEntry) => void;
}

function EmptyState({ hasAnyEntries, onClearFilters, onAdded, onOpenExisting }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-border py-16 text-center">
      <div className="flex flex-col items-center gap-1">
        <p className="text-sm font-medium text-foreground">
          {hasAnyEntries ? "No items match your filters" : "Your wishlist is empty"}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasAnyEntries
            ? "Try clearing a filter or searching for something else."
            : "Use “Add item” to save a movie, show, game, or book you want to own."}
        </p>
      </div>
      {hasAnyEntries ? (
        <Button variant="secondary" size="sm" onClick={onClearFilters}>
          Clear filters
        </Button>
      ) : (
        <AddItemButton
          onAdded={onAdded}
          onOpenExisting={onOpenExisting}
          primaryOwnership="WISHLIST"
        />
      )}
    </div>
  );
}

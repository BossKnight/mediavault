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
import { StatsPanel } from "@/features/catalog/stats-panel";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/icons";
import { useLayoutPreference } from "@/lib/layout-preference";
import { cn } from "@/lib/utils";
import type { CatalogEntry, CatalogLayout, CatalogStats } from "@/types/media";

// One row at the widest grid breakpoint (6 columns); see CatalogItemCard's
// `priority` prop.
const PRIORITY_ROW_SIZE = 6;

interface CatalogViewProps {
  initialEntries: CatalogEntry[];
  initialNextCursor: string | null;
  initialStats: CatalogStats;
  initialLayout: CatalogLayout;
}

export function CatalogView({
  initialEntries,
  initialNextCursor,
  initialStats,
  initialLayout,
}: CatalogViewProps) {
  const [stats, setStats] = useState(initialStats);
  const [layout, setLayout] = useLayoutPreference(initialLayout);
  const list = useCatalogList({
    ownership: "OWNED",
    initialEntries,
    initialNextCursor,
    onStatsChange: setStats,
  });
  const { filters, pages, notice } = list;
  const { applied } = filters;
  const { entries, nextCursor, loadingPage, loadingMore, loadError, loadMoreError } = pages;

  // True totals (from the stats query, not this page's `entries`) decide
  // whether the collection is genuinely empty, so a first-time visit
  // shows just the empty-state message and "+ Add Item," not a full row
  // of zeroed stat tiles and filters for content that doesn't exist yet.
  const hasAnyItems = stats.total > 0;

  return (
    <div
      className="flex flex-col gap-8"
      onPointerEnter={preloadItemDetailModal}
      onFocus={preloadItemDetailModal}
    >
      {hasAnyItems ? (
        <>
          <StatsPanel
            stats={stats}
            statusFilter={applied.status}
            onStatusFilterChange={filters.setStatus}
            entries={entries}
            onSelectRecommendation={list.setSelectedEntry}
          />

          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <FilterBar
              search={filters.search}
              onSearchChange={filters.setSearch}
              mediaType={applied.mediaType}
              onMediaTypeChange={filters.setMediaType}
              status={applied.status}
              onStatusChange={filters.setStatus}
              sort={applied.sort}
              onSortChange={filters.setSort}
            />
            <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:has-[[data-add-draft]]:flex-wrap lg:has-[[data-add-draft]]:flex-nowrap">
              <ViewToggle value={layout} onChange={setLayout} />
              <AddItemButton onAdded={list.handleAdded} onOpenExisting={list.setSelectedEntry} />
            </div>
          </div>

          {/* Always mounted so screen readers announce changes; sr-only keeps
              it out of the layout. */}
          <p role="status" className="sr-only">
            {loadingPage ? "Updating results..." : (notice ? listNoticeMessage(notice) : "")}
          </p>

          {notice && (
            <ListNoticeBar
              notice={notice}
              list="OWNED"
              filters={applied}
              onDismiss={list.dismissNotice}
              onClearFilters={filters.clearFilters}
            />
          )}

          {loadingPage && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader className="h-3.5 w-3.5" />
              Updating...
            </div>
          )}

          {loadError && (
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

          {entries.length === 0 && !loadingPage ? (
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
                <CatalogList entries={entries} onSelect={list.setSelectedEntry} highlightedIds={list.highlighted} />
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

          {nextCursor && (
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
        </>
      ) : (
        <EmptyState
          hasAnyEntries={false}
          onClearFilters={filters.clearFilters}
          onAdded={list.handleAdded}
          onOpenExisting={list.setSelectedEntry}
        />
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
          {hasAnyEntries ? "No items match your filters" : "Your vault is empty"}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasAnyEntries
            ? "Try clearing a filter or searching for something else."
            : "Use “Add item” to search for a movie, show, game, or book to add to your vault."}
        </p>
      </div>
      {hasAnyEntries ? (
        <Button variant="secondary" size="sm" onClick={onClearFilters}>
          Clear filters
        </Button>
      ) : (
        <AddItemButton onAdded={onAdded} onOpenExisting={onOpenExisting} />
      )}
    </div>
  );
}

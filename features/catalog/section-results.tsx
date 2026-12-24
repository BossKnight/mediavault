import type { ReactNode } from "react";
import { CatalogItemCard } from "@/features/catalog/catalog-item-card";
import { CatalogList } from "@/features/catalog/catalog-list";
import type { useCatalogPages } from "@/features/catalog/use-catalog-pages";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import {
  hasImdbData,
  listsPlatforms,
  type CatalogEntry,
  type CatalogLayout,
  type MediaType,
  type OwnershipStatus,
} from "@/types/media";

// One row at the widest grid breakpoint (6 columns); see CatalogItemCard's
// `priority` prop.
const PRIORITY_ROW_SIZE = 6;

interface SectionResultsProps {
  ownership: OwnershipStatus;
  mediaType: MediaType;
  layout: CatalogLayout;
  entries: CatalogEntry[];
  pages: ReturnType<typeof useCatalogPages>;
  highlightedIds: ReadonlySet<string>;
  // The entry in the details pane, if there is one.
  selectedId: string | null;
  onSelect: (entry: CatalogEntry) => void;
  // Shown when the search matches nothing.
  emptyState: ReactNode;
}

/** A section's titles as thumbnails or a list, with its loading and error states. */
export function SectionResults({
  ownership,
  mediaType,
  layout,
  entries,
  pages,
  highlightedIds,
  selectedId,
  onSelect,
  emptyState,
}: SectionResultsProps) {
  const { nextCursor, loadingPage, loadingMore, loadError, loadMoreError } = pages;

  return (
    <>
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

      {entries.length === 0 && !loadingPage && !loadError && emptyState}

      {entries.length > 0 && (
        <div
          // inert also blocks keyboard focus on items that are about to be
          // replaced, which pointer-events-none alone doesn't.
          inert={loadingPage || undefined}
          aria-busy={loadingPage}
          className={cn(
            "transition-opacity",
            layout === "grid" && "grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-4 2xl:grid-cols-5",
            (loadingPage || loadError) && "opacity-50",
          )}
        >
          {layout === "list" ? (
            <CatalogList
              entries={entries}
              showImdbRating={hasImdbData(mediaType)}
              showPlatform={ownership === "OWNED" && listsPlatforms(mediaType)}
              showPublisher={mediaType === "COMIC"}
              onSelect={onSelect}
              highlightedIds={highlightedIds}
              selectedId={selectedId}
              variant={ownership === "WISHLIST" ? "wishlist" : "vault"}
            />
          ) : (
            entries.map((entry, index) => (
              <CatalogItemCard
                key={entry.id}
                entry={entry}
                onSelect={onSelect}
                priority={index < PRIORITY_ROW_SIZE}
                highlighted={highlightedIds.has(entry.id)}
                selected={entry.id === selectedId}
              />
            ))
          )}
        </div>
      )}

      {nextCursor && entries.length > 0 && (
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
  );
}

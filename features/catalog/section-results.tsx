import type { ReactNode } from "react";
import { CatalogGrid } from "@/features/catalog/catalog-grid";
import { thumbnailShape } from "@/features/catalog/cover-shape";
import { CatalogList } from "@/features/catalog/catalog-list";
import { LoadMore } from "@/features/catalog/load-more";
import type { EntryGrouping } from "@/features/catalog/use-entry-chunks";
import type { useCatalogPages } from "@/features/catalog/use-catalog-pages";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import {
  formatLabel,
  hasImdbData,
  hasPublisher,
  listsPlatforms,
  type CatalogEntry,
  type CatalogLayout,
  type CatalogSort,
  type MediaType,
  type OwnershipStatus,
} from "@/types/media";

interface SectionResultsProps {
  ownership: OwnershipStatus;
  mediaType: MediaType;
  layout: CatalogLayout;
  sort: CatalogSort;
  // The game platform the section is filtered to, if any.
  platform?: string | null;
  entries: CatalogEntry[];
  pages: ReturnType<typeof useCatalogPages>;
  highlightedIds: ReadonlySet<string>;
  // The entry in the details pane, if there is one.
  selectedId: string | null;
  onSelect: (entry: CatalogEntry) => void;
  // Shown when the search matches nothing.
  emptyState: ReactNode;
}

/** The headings a sort adds. A manga entry is a whole series, so a heading would only repeat its title. */
function groupingFor(sort: CatalogSort, mediaType: MediaType): EntryGrouping | null {
  if (sort === "author") return "author";
  return sort === "series" && mediaType === "COMIC" ? "series" : null;
}

/** A section's titles as thumbnails or a list, with its loading and error states. */
export function SectionResults({
  ownership,
  mediaType,
  layout,
  sort,
  platform = null,
  entries,
  pages,
  highlightedIds,
  selectedId,
  onSelect,
  emptyState,
}: SectionResultsProps) {
  const { nextCursor, loadingPage, loadError } = pages;
  const groupBy = groupingFor(sort, mediaType);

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
            (loadingPage || loadError) && "opacity-50",
          )}
        >
          {layout === "list" ? (
            <CatalogList
              entries={entries}
              showImdbRating={hasImdbData(mediaType)}
              showPlatform={listsPlatforms(mediaType)}
              platformLabel={ownership === "WISHLIST" ? "Wanted" : formatLabel(mediaType)}
              showAuthor={mediaType === "BOOK"}
              groupBy={groupBy}
              showPublisher={hasPublisher(mediaType)}
              showVolumes={ownership === "OWNED" && mediaType === "MANGA"}
              onSelect={onSelect}
              highlightedIds={highlightedIds}
              selectedId={selectedId}
              variant={ownership === "WISHLIST" ? "wishlist" : "vault"}
            />
          ) : (
            <CatalogGrid
              entries={entries}
              groupBy={groupBy}
              shape={thumbnailShape(mediaType, platform)}
              highlightedIds={highlightedIds}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          )}
        </div>
      )}

      {nextCursor && entries.length > 0 && <LoadMore pages={pages} />}
    </>
  );
}

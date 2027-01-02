import type { ReactNode } from "react";
import dynamic from "next/dynamic";
import { CatalogGrid } from "@/features/catalog/catalog-grid";
import { thumbnailShape } from "@/features/catalog/cover-shape";
import type { TableSort } from "@/features/catalog/catalog-table";
import { FirstScreen } from "@/features/catalog/first-screen";
import { LoadMore } from "@/features/catalog/load-more";
import type { EntryGrouping } from "@/features/catalog/use-entry-chunks";
import type { useCatalogPages } from "@/features/catalog/use-catalog-pages";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/icons";
import { hasTable } from "@/lib/catalog-params";
import { CATALOG_PAGE_SIZE } from "@/lib/page-size";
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

// Most sections open on thumbnails, so the other views load when first shown.
const CatalogList = dynamic(() => import("@/features/catalog/catalog-list").then((mod) => mod.CatalogList));
const CatalogTable = dynamic(() => import("@/features/catalog/catalog-table").then((mod) => mod.CatalogTable));
const CatalogCards = dynamic(() => import("@/features/catalog/catalog-cards").then((mod) => mod.CatalogCards));

interface SectionResultsProps extends TableSort {
  ownership: OwnershipStatus;
  mediaType: MediaType;
  layout: CatalogLayout;
  // The game platform the section is filtered to, if any.
  platform?: string | null;
  entries: CatalogEntry[];
  pages: ReturnType<typeof useCatalogPages>;
  highlightedIds: ReadonlySet<string>;
  // The entry in the details pane, if there is one.
  selectedId: string | null;
  onSelect: (entry: CatalogEntry) => void;
  onEdit: (entry: CatalogEntry) => void;
  // Shown when the search matches nothing.
  emptyState: ReactNode;
}

/** The headings a sort adds. A manga entry is a whole series, so a heading would only repeat its title. */
function groupingFor(sort: CatalogSort, mediaType: MediaType): EntryGrouping | null {
  if (sort === "author") return "author";
  return sort === "series" && mediaType === "COMIC" ? "series" : null;
}

/** A section's titles in the chosen layout, with its loading and error states. */
export function SectionResults({
  ownership,
  mediaType,
  layout,
  sort,
  descending,
  onSort,
  platform = null,
  entries,
  pages,
  highlightedIds,
  selectedId,
  onSelect,
  onEdit,
  emptyState,
}: SectionResultsProps) {
  const { nextCursor, loadingPage, loadError } = pages;
  const groupBy = groupingFor(sort, mediaType);
  const isTable = layout === "list" && hasTable(ownership, mediaType);
  const itemProps = { entries, highlightedIds, selectedId, onSelect };

  // Ready before anyone scrolls that far. Later pages wait until the end of the list comes near.
  function loadSecondPage() {
    if (pages.entries.length <= CATALOG_PAGE_SIZE && !loadError) void pages.loadMore();
  }

  return (
    // Positioned, so the pill below covers the old titles rather than moving them.
    <div className="relative flex flex-col gap-6">
      {loadingPage && (
        <div
          className={cn(
            "z-10 flex items-center gap-2 self-center rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-surface-foreground",
            entries.length > 0 && "absolute top-16 shadow-md",
          )}
        >
          <Loader className="h-3.5 w-3.5" />
          Updating...
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-card border border-danger/40 bg-danger-muted px-4 py-3 text-sm text-danger-muted-foreground"
        >
          <span>{loadError}</span>
          <Button variant="secondary" size="sm" onClick={pages.reload}>
            Retry
          </Button>
        </div>
      )}

      {entries.length === 0 && !loadingPage && !loadError && emptyState}

      {entries.length > 0 && (
        <FirstScreen isLoading={loadingPage} onLoaded={loadSecondPage}>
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
            {isTable && (
              <div className="hidden sm:block">
                <CatalogTable {...itemProps} mediaType={mediaType} sort={sort} descending={descending} onSort={onSort} onEdit={onEdit} />
              </div>
            )}
            {layout === "list" && (
              // Phones are too narrow for the table.
              <div className={cn(isTable && "sm:hidden")}>
                <CatalogList
                  {...itemProps}
                  showImdbRating={hasImdbData(mediaType)}
                  showPlatform={listsPlatforms(mediaType)}
                  platformLabel={ownership === "WISHLIST" ? "Wanted" : formatLabel(mediaType)}
                  showAuthor={mediaType === "BOOK"}
                  groupBy={groupBy}
                  showPublisher={hasPublisher(mediaType)}
                  showVolumes={ownership === "OWNED" && mediaType === "MANGA"}
                  variant={ownership === "WISHLIST" ? "wishlist" : "vault"}
                />
              </div>
            )}
            {layout === "cards" && <CatalogCards {...itemProps} />}
            {layout === "grid" && (
              <CatalogGrid {...itemProps} groupBy={groupBy} shape={thumbnailShape(mediaType, platform)} />
            )}
          </div>
        </FirstScreen>
      )}

      {nextCursor && entries.length > 0 && <LoadMore pages={pages} />}
    </div>
  );
}

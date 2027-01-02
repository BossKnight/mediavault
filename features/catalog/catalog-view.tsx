"use client";

import { useState } from "react";
import { FilterBar } from "@/features/catalog/filter-bar";
import { SectionResults } from "@/features/catalog/section-results";
import { ViewToggle } from "@/features/catalog/view-toggle";
import { JumpToLetter } from "@/features/catalog/jump-to-letter";
import { AddItemButton, LazyEmptyState, LazyListNoticeBar } from "@/features/catalog/lazy-modals";
import { DetailsPane } from "@/features/catalog/details-pane";
import { DetailsToggle } from "@/features/catalog/details-toggle";
import { FilterTags } from "@/features/catalog/filter-tags";
import { SectionFilterControl } from "@/features/catalog/section-filter-control";
import { MediaTypeTabs } from "@/features/catalog/media-type-tabs";
import { useCatalogList } from "@/features/catalog/use-catalog-list";
import { useEntrySelection } from "@/features/catalog/use-entry-selection";
import { COLUMNS_WITH_DETAILS, COLUMNS_WITHOUT_DETAILS } from "@/features/catalog/vault-layout";
import { cn } from "@/lib/utils";
import { listNoticeMessage } from "@/lib/added-notice";
import { hasTable, readSectionLayout, sectionLayouts, sectionSorts } from "@/lib/catalog-params";
import { useDetailsPreference, useLayoutPreference } from "@/lib/layout-preference";
import type {
  CatalogEntry,
  CatalogLayout,
  CatalogStats,
  OwnershipStatus,
  SectionFilter,
} from "@/types/media";

// Fewer fit on about two phone screens.
const MIN_ENTRIES_TO_JUMP = 30;

interface CatalogViewProps {
  ownership: OwnershipStatus;
  initialEntries: CatalogEntry[];
  initialNextCursor: string | null;
  // Missing when nothing is chosen.
  initialFilters?: SectionFilter[];
  initialStats: CatalogStats;
  initialLayout: CatalogLayout;
  // "hidden" when the user turned off the details beside the list.
  initialDetails?: string;
}

/** The vault or wishlist, one media type's section at a time. */
export function CatalogView({
  ownership,
  initialEntries,
  initialNextCursor,
  initialFilters,
  initialStats,
  initialLayout,
  initialDetails = "shown",
}: CatalogViewProps) {
  const [stats, setStats] = useState(initialStats);
  const [savedLayout, setLayout] = useLayoutPreference(initialLayout);
  const [details, setDetails] = useDetailsPreference(initialDetails);
  const detailsHidden = details === "hidden";
  const list = useCatalogList({
    ownership,
    initialEntries,
    initialNextCursor,
    initialFilters,
    onStatsChange: setStats,
  });
  const { filters, pages, entries, notice } = list;
  const { mediaType, choices, sort, descending } = filters.applied;
  const layout = readSectionLayout(savedLayout, ownership, mediaType);
  // Its eight columns need the details pane's space, so details slide over it instead.
  const isListWide = layout === "list" && hasTable(ownership, mediaType) && mediaType === "BOOK";
  // With nothing found and no title open, the pane would be an empty box. This asks what loaded last, not what's on
  // screen, because a section that is still loading would otherwise widen the page and then narrow it again.
  const hasDetailsToShow = pages.entries.length > 0 || list.selectedEntry !== null;
  const hasPane = !isListWide && !detailsHidden && hasDetailsToShow;
  const selection = useEntrySelection(ownership, list, !hasPane);
  const { paneRef, paneEntry, openEntry, changeSection } = selection;

  // True totals (from the stats query, not the loaded page) tell an empty
  // section apart from a search with no results.
  const sectionFilters = stats.filters[mediaType] ?? [];
  const hasAnyItems = stats.byMediaType[mediaType] > 0;

  const emptyState = (
    <LazyEmptyState
      ownership={ownership}
      mediaType={mediaType}
      hasAnyEntries={hasAnyItems}
      search={filters.applied.q}
      hasChoices={Object.values(choices).some(Boolean)}
      onClearFilters={filters.clearFilters}
      onSectionChange={changeSection}
    />
  );

  return (
    <div
      // The columns of the titles follow whether the pane narrows them.
      data-pane={hasPane || undefined}
      className={cn(
        "group/vault grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-2 gap-y-4 sm:gap-x-6 sm:gap-y-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start",
        hasAnyItems && hasPane ? COLUMNS_WITH_DETAILS : COLUMNS_WITHOUT_DETAILS,
      )}
    >
      {/* `contents` lets one set of controls stack above the list on smaller
          screens and become a pane of its own on wide ones. */}
      <div className="contents xl:sticky xl:top-6 xl:flex xl:flex-col xl:gap-6">
        <div className="col-span-3 sm:col-span-2">
          <MediaTypeTabs value={mediaType} counts={stats.byMediaType} onChange={changeSection} />
        </div>
        {hasAnyItems && (
          <FilterBar
            search={filters.search}
            onSearchChange={filters.setSearch}
            searchesAuthors={mediaType === "BOOK"}
            sort={sort}
            onSortChange={filters.setSort}
            sortOptions={sectionSorts(ownership, mediaType)}
          >
            {sort === "title" && !descending && entries.length >= MIN_ENTRIES_TO_JUMP && <JumpToLetter pages={pages} />}
            <SectionFilterControl
              key={mediaType}
              mediaType={mediaType}
              filters={sectionFilters}
              narrowedFilters={pages.narrowedFilters}
              choices={choices}
              onChange={filters.setChoice}
            />
          </FilterBar>
        )}
      </div>

      <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-6">
        <div className="contents items-center gap-2 sm:col-start-2 sm:flex sm:flex-nowrap sm:has-[[data-add-draft]]:flex-wrap lg:has-[[data-add-draft]]:flex-nowrap xl:justify-end">
          {hasAnyItems && !isListWide && hasDetailsToShow && (
            <DetailsToggle
              isHidden={detailsHidden}
              onToggle={() => {
                // Otherwise the open title would slide over the list at once.
                selection.closeDrawer();
                setDetails(detailsHidden ? "shown" : "hidden");
              }}
            />
          )}
          {hasAnyItems && <ViewToggle value={layout} onChange={setLayout} layouts={sectionLayouts(ownership, mediaType)} />}
          {/* Stays mounted when a section gets its first item, so its dialog
              isn't closed on someone adding several in a row. */}
          <AddItemButton
            onAdded={list.handleAdded}
            onOpenExisting={openEntry}
            primaryOwnership={ownership}
            defaultMediaType={mediaType}
            isBesideSearch={hasAnyItems}
          />
        </div>

        <div data-below-top-section className="col-span-3 flex min-w-0 flex-col gap-6 sm:col-span-2">
          {/* Always mounted so screen readers announce changes; sr-only keeps
              it out of the layout. */}
          <p role="status" className="sr-only">
            {hasAnyItems && pages.loadingPage ? "Updating results..." : notice ? listNoticeMessage(notice) : ""}
          </p>

          {notice && (
            <LazyListNoticeBar
              notice={notice}
              list={ownership}
              filters={filters.applied}
              onSectionChange={changeSection}
              onDismiss={list.dismissNotice}
              onClearFilters={filters.clearFilters}
            />
          )}

          <FilterTags
            mediaType={mediaType}
            choices={choices}
            onRemove={(key) => filters.setChoice(key, null)}
            onClear={filters.clearChoices}
          />

          {hasAnyItems ? (
            <SectionResults
              ownership={ownership}
              mediaType={mediaType}
              layout={layout}
              sort={sort}
              descending={descending}
              onSort={filters.sortByColumn}
              platform={choices.format}
              entries={entries}
              pages={pages}
              highlightedIds={list.highlighted}
              selectedId={paneEntry?.id ?? null}
              onSelect={openEntry}
              onEdit={selection.editEntry}
              emptyState={emptyState}
            />
          ) : (
            emptyState
          )}
        </div>
      </div>

      {hasAnyItems && (
        <DetailsPane
          ref={paneRef}
          entry={paneEntry}
          onUpdated={list.handleUpdated}
          onDeleted={list.handleDeleted}
          onEdit={list.setSelectedEntry}
          siblings={{ entries, loadMore: () => void pages.loadMore() }}
          onShowEntry={selection.showEdited}
          editedId={selection.editedId}
          editRequest={selection.editRequest}
          hasOwnColumn={hasPane}
          display={selection.display}
          onClose={selection.closeDrawer}
        />
      )}
    </div>
  );
}

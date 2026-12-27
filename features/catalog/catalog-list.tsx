"use client";

import type { ReactElement } from "react";
import { CatalogListRow, GENRE_COLUMN } from "@/features/catalog/catalog-list-row";
import { chunkEntries, useChunkReveal, type EntryChunk, type EntryGrouping } from "@/features/catalog/use-entry-chunks";
import { cn } from "@/lib/utils";
import type { CatalogEntry } from "@/types/media";

// A row whose title fits on one line, in pixels.
const ROW_HEIGHT = 77;

// Cover, title, author, year, genre and format: the most a grouped list has, for the headings across them.
const MAX_COLUMNS = 6;

// Phones hide the headings' text, so their cells take no space there.
const HEADER_CELL = "px-4 font-medium sm:py-2.5";

const HEADER_LABEL = "max-sm:sr-only";

// Fixed, so columns stay put as more titles load.
const NUMBER_COLUMN = "sm:w-20";

interface CatalogListProps {
  entries: CatalogEntry[];
  onSelect: (entry: CatalogEntry) => void;
  variant?: "vault" | "wishlist";
  // The formats owned, or the one wanted on the wishlist. Off for comics.
  showPlatform?: boolean;
  // That column's heading: games have platforms, the rest have formats.
  platformLabel?: string;
  // Books only.
  showAuthor?: boolean;
  // Puts each author's or series' titles under its name.
  groupBy?: EntryGrouping | null;
  // Comics and manga only.
  showPublisher?: boolean;
  // Owned manga only.
  showVolumes?: boolean;
  // Movies and TV shows only.
  showImdbRating?: boolean;
  // Just-added entries, tinted while the page's "Added ..." notice shows.
  highlightedIds?: ReadonlySet<string>;
  // The entry in the pane beside the list, if there is one.
  selectedId?: string | null;
}

/**
 * The vault or wishlist as a list with cover thumbnails. The title is the
 * button that opens an item, so the table stays a real table for screen
 * readers while the whole row is clickable.
 */
export function CatalogList({
  entries,
  onSelect,
  variant = "vault",
  showPlatform = false,
  platformLabel = "Format",
  showAuthor = false,
  groupBy = null,
  showPublisher = false,
  showVolumes = false,
  showImdbRating = false,
  highlightedIds,
  selectedId = null,
}: CatalogListProps) {
  return (
    <div className="overflow-hidden rounded-card border border-border bg-surface">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{variant === "vault" ? "Your vault" : "Your wishlist"}</caption>
        <thead>
          <tr className="border-border/40 text-xs uppercase tracking-wide text-muted-foreground sm:border-b">
            <th scope="col" className="w-14 pl-4 sm:py-2.5">
              <span className="sr-only">Cover</span>
            </th>
            <th scope="col" className={HEADER_CELL}>
              <span className={HEADER_LABEL}>Title</span>
            </th>
            {showAuthor && (
              <th scope="col" className={cn(HEADER_CELL, "hidden sm:table-cell")}>
                Author
              </th>
            )}
            <th scope="col" className={cn(HEADER_CELL, NUMBER_COLUMN, "hidden sm:table-cell")}>
              Year
            </th>
            {showImdbRating && (
              <th scope="col" className={cn(HEADER_CELL, NUMBER_COLUMN)}>
                <span className={HEADER_LABEL}>IMDb</span>
              </th>
            )}
            <th scope="col" className={cn(HEADER_CELL, GENRE_COLUMN)}>
              Genre
            </th>
            {showPublisher && (
              <th scope="col" className={cn(HEADER_CELL, "hidden sm:table-cell")}>
                Publisher
              </th>
            )}
            {showVolumes && (
              <th scope="col" className={cn(HEADER_CELL, "hidden sm:table-cell")}>
                Volumes
              </th>
            )}
            {showPlatform && (
              <th scope="col" className={cn(HEADER_CELL, "hidden w-1/4 sm:table-cell")}>
                {platformLabel}
              </th>
            )}
          </tr>
        </thead>
        {chunkEntries(entries, groupBy).map((chunk) => (
          <ListChunk key={chunk.start} chunk={chunk}>
            {chunk.entries.map((entry) => (
              <CatalogListRow
                key={entry.id}
                entry={entry}
                onSelect={onSelect}
                showPlatform={showPlatform}
                showAuthor={showAuthor}
                isUnderAuthor={groupBy === "author"}
                showPublisher={showPublisher}
                showVolumes={showVolumes}
                showImdbRating={showImdbRating}
                highlighted={highlightedIds?.has(entry.id) ?? false}
                selected={entry.id === selectedId}
              />
            ))}
          </ListChunk>
        ))}
      </table>
    </div>
  );
}

/** Rows that hold their space until they're near the screen. */
function ListChunk({ chunk, children }: { chunk: EntryChunk; children: ReactElement[] }) {
  const { chunkRef, revealed } = useChunkReveal<HTMLTableSectionElement>(chunk);

  return (
    <tbody ref={chunkRef} className="border-b border-border/40 last:border-0">
      {chunk.heading && (
        <tr className="border-b border-border/40 bg-surface-raised">
          <th scope="rowgroup" colSpan={MAX_COLUMNS} className="px-4 py-2 font-semibold text-surface-foreground">
            {chunk.heading}
          </th>
        </tr>
      )}
      {revealed
        ? children
        : chunk.entries.map(({ id }) => (
            <tr key={id} data-entry-id={id} aria-hidden="true" style={{ height: ROW_HEIGHT }} />
          ))}
    </tbody>
  );
}

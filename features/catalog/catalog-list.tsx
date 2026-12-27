"use client";

import type { ReactElement } from "react";
import { CoverArt } from "@/features/catalog/cover-art";
import { EntryCoverImage } from "@/features/catalog/entry-cover-image";
import { ImdbRating } from "@/features/catalog/imdb-rating";
import { chunkEntries, useChunkReveal, type EntryChunk, type EntryGrouping } from "@/features/catalog/use-entry-chunks";
import { cn } from "@/lib/utils";
import { getDisplayCoverUrl, getDisplayTitle, platformName, type CatalogEntry } from "@/types/media";

// Books can carry six subjects, which would swamp the row.
const MAX_VISIBLE_GENRES = 3;

// Under the title instead on phones, and where the details pane narrows the list.
const GENRE_COLUMN = "hidden md:table-cell xl:hidden 2xl:table-cell";

// A row whose title fits on one line, in pixels.
const ROW_HEIGHT = 77;

// Cover, title, author, year, genre and format: the most a grouped list has, for the headings across them.
const MAX_COLUMNS = 6;

const HEADER_CELL = "px-4 py-2.5 font-medium";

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
          <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
            <th scope="col" className="w-14 py-2.5 pl-4">
              <span className="sr-only">Cover</span>
            </th>
            <th scope="col" className={HEADER_CELL}>
              Title
            </th>
            {showAuthor && (
              <th scope="col" className={cn(HEADER_CELL, "hidden sm:table-cell")}>
                Author
              </th>
            )}
            <th scope="col" className={cn(HEADER_CELL, "hidden sm:table-cell")}>
              Year
            </th>
            {showImdbRating && (
              <th scope="col" className={HEADER_CELL}>
                IMDb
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
              <th scope="col" className={cn(HEADER_CELL, "hidden sm:table-cell")}>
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
    <tbody ref={chunkRef} className="border-b border-border last:border-0">
      {chunk.heading && (
        <tr className="border-b border-border bg-surface-raised">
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

interface CatalogListRowProps {
  entry: CatalogEntry;
  onSelect: (entry: CatalogEntry) => void;
  showPlatform: boolean;
  showAuthor: boolean;
  showPublisher: boolean;
  showVolumes: boolean;
  showImdbRating: boolean;
  highlighted: boolean;
  selected: boolean;
}

function CatalogListRow({
  entry,
  onSelect,
  showPlatform,
  showAuthor,
  showPublisher,
  showVolumes,
  showImdbRating,
  highlighted,
  selected,
}: CatalogListRowProps) {
  const { mediaItem } = entry;
  const title = getDisplayTitle(entry);
  const year = mediaItem.releaseDate?.slice(0, 4) ?? null;
  const genres = mediaItem.genres.slice(0, MAX_VISIBLE_GENRES).join(", ");
  const author = mediaItem.author?.name;
  const publisher = mediaItem.comic?.publisher;
  const platforms = entry.ownership === "WISHLIST" ? entry.wantedFormat && platformName(entry.wantedFormat) : entry.platforms.map(platformName).join(", ");
  // Phones have no room for every column, so these sit under the title.
  const subline = [
    showAuthor && author,
    year ?? "Unknown year",
    showPublisher && publisher,
    showVolumes && entry.volumeRuns && `Vol. ${entry.volumeRuns}`,
    showPlatform && (entry.ownership === "WISHLIST" && platforms ? `Want ${platforms}` : platforms),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <tr
      data-entry-id={entry.id}
      onClick={() => onSelect(entry)}
      className={cn(
        "cursor-pointer border-b border-border last:border-0 hover:bg-surface-raised",
        (highlighted || selected) && "bg-accent-muted hover:bg-accent-muted",
      )}
    >
      <td className="py-2 pl-4">
        <div className="relative h-[60px] w-10 overflow-hidden rounded bg-surface-raised">
          {getDisplayCoverUrl(entry) ? (
            <EntryCoverImage entry={entry} sizes="40px" className={mediaItem.mediaType === "GAME" ? "object-contain" : "object-cover"} />
          ) : (
            <CoverArt
              id={mediaItem.id}
              title={title}
              mediaType={mediaItem.mediaType}
              size="small"
              className="h-full w-full"
            />
          )}
        </div>
      </td>
      <td className="px-4 py-2">
        <button
          type="button"
          onClick={(event) => {
            // The row's own click handler opens it too.
            event.stopPropagation();
            onSelect(entry);
          }}
          aria-current={selected || undefined}
          className="focus-ring rounded text-left font-medium text-surface-foreground"
        >
          {title}
        </button>
        {entry.seriesNumber && <p className="mt-0.5 text-xs text-surface-foreground">{entry.seriesNumber}</p>}
        <p className="mt-0.5 text-xs text-muted-foreground sm:hidden">{subline}</p>
        {genres && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground md:hidden xl:block 2xl:hidden">{genres}</p>}
      </td>
      {showAuthor && (
        <td className="hidden px-4 py-2 text-muted-foreground sm:table-cell">
          {author || <span className="sr-only">Unknown</span>}
        </td>
      )}
      <td className="hidden whitespace-nowrap px-4 py-2 text-muted-foreground sm:table-cell">
        {year ?? "Unknown"}
      </td>
      {showImdbRating && (
        <td className="px-4 py-2 text-surface-foreground">
          {mediaItem.imdbRating === null ? (
            <span className="sr-only">Not rated</span>
          ) : (
            <ImdbRating rating={mediaItem.imdbRating} />
          )}
        </td>
      )}
      <td className={cn("px-4 py-2 text-muted-foreground", GENRE_COLUMN)}>
        {genres || <span className="sr-only">None</span>}
      </td>
      {showPublisher && (
        <td className="hidden px-4 py-2 text-muted-foreground sm:table-cell">
          {publisher || <span className="sr-only">Unknown</span>}
        </td>
      )}
      {showVolumes && (
        <td className="hidden px-4 py-2 text-muted-foreground sm:table-cell">
          {entry.volumeRuns || <span className="sr-only">None recorded</span>}
        </td>
      )}
      {showPlatform && (
        <td className="hidden px-4 py-2 text-muted-foreground sm:table-cell">
          {platforms || <span className="sr-only">None</span>}
        </td>
      )}
    </tr>
  );
}

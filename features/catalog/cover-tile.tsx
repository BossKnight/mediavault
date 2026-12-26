"use client";

import { CoverFrame } from "@/features/catalog/cover-frame";
import { coverShape } from "@/features/catalog/cover-shape";
import { cn } from "@/lib/utils";
import { getDisplayTitle, type CatalogEntry } from "@/types/media";

export const COVER_GRID =
  "grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-4 2xl:grid-cols-6";
/** For boxes wider than they are tall, which would be tiny in the columns above. */
export const WIDE_COVER_GRID =
  "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-3 2xl:grid-cols-4";
/** For covers that keep their own shapes, at one height. */
export const COVER_ROWS = "flex flex-wrap gap-3 sm:gap-4";

// A tile's height in COVER_ROWS. Its width follows from the cover's shape.
const ROW_TILE = "h-32 flex-none sm:h-44";

// A tile's width in COVER_GRID, rounded up.
const COVER_SIZES =
  "(min-width: 1536px) 140px, (min-width: 1280px) 175px, (min-width: 1024px) 180px, (min-width: 768px) 19vw, (min-width: 640px) 24vw, 31vw";

/** How a tile gets its size: from the grid's columns and one shared shape, or from a row's height and its own. */
function tileSize(entry: CatalogEntry, shape: number | null) {
  return shape ? { style: undefined, className: undefined } : { style: { aspectRatio: coverShape(entry) }, className: ROW_TILE };
}

interface CoverTileProps {
  entry: CatalogEntry;
  // Every tile's width over its height, or null when each keeps its own.
  shape: number | null;
  onSelect: (entry: CatalogEntry) => void;
  // Set for the first visible row so Next eagerly fetches (and hints as high
  // fetch-priority) whichever of them is likely this page's LCP element.
  priority?: boolean;
  // Just added: ringed while the page's "Added ..." notice shows.
  highlighted?: boolean;
  // Its details are in the panel beside the grid.
  selected?: boolean;
}

/** A title in the thumbnail view: only its cover, with the name for screen readers and on hover. */
export function CoverTile({ entry, shape, onSelect, priority, highlighted, selected }: CoverTileProps) {
  const name = [getDisplayTitle(entry), entry.seriesNumber].filter(Boolean).join(", ");
  const size = tileSize(entry, shape);

  return (
    <button
      type="button"
      onClick={() => onSelect(entry)}
      title={name}
      aria-label={name}
      aria-current={selected || undefined}
      style={size.style}
      className={cn(
        "focus-ring block overflow-hidden rounded-lg border border-border transition-colors hover:border-muted-foreground",
        size.className,
        (selected || highlighted) && "border-accent ring-2 ring-accent",
      )}
    >
      <CoverFrame
        entry={entry}
        sizes={COVER_SIZES}
        shape={shape ?? undefined}
        priority={priority}
        className={shape ? undefined : "h-full"}
      />
    </button>
  );
}

/** Holds a tile's space until it's near the screen. */
export function BlankTile({ entry, shape }: Pick<CoverTileProps, "entry" | "shape">) {
  const size = tileSize(entry, shape);

  return (
    <div style={size.style} className={cn("rounded-lg border border-border", size.className)}>
      <div style={shape ? { aspectRatio: shape } : undefined} className={cn("bg-surface-raised", !shape && "h-full")} />
    </div>
  );
}

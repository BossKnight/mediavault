"use client";

import { CoverFrame } from "@/features/catalog/cover-frame";
import { cn } from "@/lib/utils";
import { getDisplayTitle, type CatalogEntry } from "@/types/media";

export const COVER_GRID =
  "grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-4 2xl:grid-cols-6";

// A tile's width in COVER_GRID, rounded up.
const COVER_SIZES =
  "(min-width: 1536px) 140px, (min-width: 1280px) 175px, (min-width: 1024px) 180px, (min-width: 768px) 19vw, (min-width: 640px) 24vw, 31vw";

interface CoverTileProps {
  entry: CatalogEntry;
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
export function CoverTile({ entry, onSelect, priority, highlighted, selected }: CoverTileProps) {
  const name = [getDisplayTitle(entry), entry.seriesNumber].filter(Boolean).join(", ");

  return (
    <button
      type="button"
      onClick={() => onSelect(entry)}
      title={name}
      aria-label={name}
      aria-current={selected || undefined}
      className={cn(
        "focus-ring block overflow-hidden rounded-lg border border-border transition-colors hover:border-muted-foreground",
        (selected || highlighted) && "border-accent ring-2 ring-accent",
      )}
    >
      <CoverFrame entry={entry} sizes={COVER_SIZES} priority={priority} />
    </button>
  );
}

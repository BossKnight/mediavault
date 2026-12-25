import { COVER_GRID, CoverTile } from "@/features/catalog/cover-tile";
import { chunkEntries, useChunkReveal } from "@/features/catalog/use-entry-chunks";
import { coverAspect } from "@/features/catalog/cover-frame";
import { cn } from "@/lib/utils";
import type { CatalogEntry } from "@/types/media";

// One row where the grid is widest; see CoverTile's `priority` prop.
const PRIORITY_ROW_SIZE = 6;

interface CatalogGridProps {
  entries: CatalogEntry[];
  highlightedIds: ReadonlySet<string>;
  selectedId: string | null;
  onSelect: (entry: CatalogEntry) => void;
}

/** A section's titles as cover thumbnails. */
export function CatalogGrid({ entries, ...tileProps }: CatalogGridProps) {
  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      {chunkEntries(entries).map((chunk, index) => (
        <GridChunk key={index} entries={chunk} isFirst={index === 0} {...tileProps} />
      ))}
    </div>
  );
}

function GridChunk({ entries, isFirst, highlightedIds, selectedId, onSelect }: CatalogGridProps & { isFirst: boolean }) {
  const { chunkRef, revealed } = useChunkReveal<HTMLDivElement>(isFirst);

  return (
    <div ref={chunkRef} className={COVER_GRID}>
      {entries.map((entry, index) =>
        revealed ? (
          <CoverTile
            key={entry.id}
            entry={entry}
            onSelect={onSelect}
            priority={isFirst && index < PRIORITY_ROW_SIZE}
            highlighted={highlightedIds.has(entry.id)}
            selected={entry.id === selectedId}
          />
        ) : (
          <div key={entry.id} className="rounded-lg border border-border">
            <div className={cn("bg-surface-raised", coverAspect(entry.mediaItem.mediaType))} />
          </div>
        ),
      )}
    </div>
  );
}

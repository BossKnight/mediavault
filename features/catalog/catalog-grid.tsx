import { COVER_GRID, CoverTile } from "@/features/catalog/cover-tile";
import { chunkEntries, useChunkReveal, type EntryChunk, type EntryGrouping } from "@/features/catalog/use-entry-chunks";
import { coverAspect } from "@/features/catalog/cover-frame";
import { cn } from "@/lib/utils";
import type { CatalogEntry } from "@/types/media";

// One row where the grid is widest; see CoverTile's `priority` prop.
const PRIORITY_ROW_SIZE = 6;

interface TileProps {
  highlightedIds: ReadonlySet<string>;
  selectedId: string | null;
  onSelect: (entry: CatalogEntry) => void;
}

interface CatalogGridProps extends TileProps {
  entries: CatalogEntry[];
  // Puts each author's or series' titles under its name.
  groupBy?: EntryGrouping | null;
}

/** A section's titles as cover thumbnails. */
export function CatalogGrid({ entries, groupBy, ...tileProps }: CatalogGridProps) {
  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      {chunkEntries(entries, groupBy).map((chunk) => (
        <GridChunk key={chunk.start} chunk={chunk} {...tileProps} />
      ))}
    </div>
  );
}

function GridChunk({ chunk, highlightedIds, selectedId, onSelect }: TileProps & { chunk: EntryChunk }) {
  const { chunkRef, revealed } = useChunkReveal<HTMLDivElement>(chunk);

  return (
    <div ref={chunkRef} className={COVER_GRID}>
      {chunk.heading && (
        <h2 className="col-span-full border-b border-border pb-1.5 text-sm font-semibold text-foreground [div+div>&]:mt-4">
          {chunk.heading}
        </h2>
      )}
      {chunk.entries.map((entry, index) =>
        revealed ? (
          <CoverTile
            key={entry.id}
            entry={entry}
            onSelect={onSelect}
            priority={chunk.start + index < PRIORITY_ROW_SIZE}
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

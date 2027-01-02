import { COVER_GRID, COVER_ROWS, WIDE_COVER_GRID } from "@/features/catalog/cover-grid";
import { BlankTile, CoverTile } from "@/features/catalog/cover-tile";
import { FIRST_SCREEN_COVERS } from "@/features/catalog/first-screen";
import { chunkEntries, useChunkReveal, type EntryChunk, type EntryGrouping } from "@/features/catalog/use-entry-chunks";
import type { CatalogEntry } from "@/types/media";

// One row where the grid is widest; see CoverTile's `priority` prop.
const PRIORITY_ROW_SIZE = 6;

interface TileProps {
  // Every thumbnail's width over its height, or null when each keeps its own.
  shape: number | null;
  highlightedIds: ReadonlySet<string>;
  selectedId: string | null;
  onSelect: (entry: CatalogEntry) => void;
}

interface CatalogGridProps extends TileProps {
  entries: CatalogEntry[];
  // Puts each author's or series' titles under its name.
  groupBy?: EntryGrouping | null;
}

/** Lays out one part of the grid. Covers of mixed shapes run on from one part to the next, so no row ends early. */
function chunkLayout(shape: number | null): string {
  if (shape === null) return "contents";
  return shape > 1.2 ? WIDE_COVER_GRID : COVER_GRID;
}

/** A section's titles as cover thumbnails. */
export function CatalogGrid({ entries, groupBy, ...tileProps }: CatalogGridProps) {
  return (
    <div className={tileProps.shape === null ? COVER_ROWS : "flex flex-col gap-3 sm:gap-4"}>
      {chunkEntries(entries, groupBy).map((chunk) => (
        <GridChunk key={chunk.start} chunk={chunk} {...tileProps} />
      ))}
    </div>
  );
}

function GridChunk({ chunk, shape, highlightedIds, selectedId, onSelect }: TileProps & { chunk: EntryChunk }) {
  const { chunkRef, revealed } = useChunkReveal<HTMLDivElement>(chunk);
  const firstCovers = shape === null ? FIRST_SCREEN_COVERS.mixed : FIRST_SCREEN_COVERS.even;

  return (
    <div ref={chunkRef} className={chunkLayout(shape)}>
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
            shape={shape}
            onSelect={onSelect}
            priority={chunk.start + index < PRIORITY_ROW_SIZE}
            waits={chunk.start + index >= firstCovers}
            highlighted={highlightedIds.has(entry.id)}
            selected={entry.id === selectedId}
          />
        ) : (
          <BlankTile key={entry.id} entry={entry} shape={shape} />
        ),
      )}
    </div>
  );
}

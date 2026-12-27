import type { ReactElement } from "react";
import { ChevronDown, Pencil } from "@/components/ui/icons";
import { chunkEntries, useChunkReveal, type EntryChunk } from "@/features/catalog/use-entry-chunks";
import { ROW_STATES, ROW_TITLE, SELECTED_EDGE } from "@/features/catalog/row-styles";
import { tableColumns, type TableColumn } from "@/lib/table-columns";
import { cn } from "@/lib/utils";
import { getDisplayTitle, type CatalogEntry, type CatalogSort, type MediaType } from "@/types/media";

// A row with one line in every cell, in pixels.
const ROW_HEIGHT = 37;

export interface TableSort {
  sort: CatalogSort;
  descending: boolean;
  // Sorts by a column, or turns its order around when it's the one in use.
  onSort: (sort: CatalogSort) => void;
}

interface CatalogTableProps extends TableSort {
  mediaType: MediaType;
  entries: CatalogEntry[];
  onSelect: (entry: CatalogEntry) => void;
  onEdit: (entry: CatalogEntry) => void;
  // Just-added entries, tinted while the page's "Added ..." notice shows.
  highlightedIds: ReadonlySet<string>;
  // The entry in the panel beside the list, if there is one.
  selectedId: string | null;
}

/** A section as a compact table, for comparing many titles at once. Too wide for phones. */
export function CatalogTable({ mediaType, entries, highlightedIds, selectedId, onSelect, onEdit, ...sorting }: CatalogTableProps) {
  const columns = tableColumns(mediaType);

  return (
    // Positioned, so that text only screen readers see scrolls with it rather than widening the page.
    <div className="relative overflow-x-auto rounded-card [contain:inline-size] border border-border bg-surface">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Your vault</caption>
        <thead>
          <tr className="border-b border-border/40">
            <th scope="col" className="w-10">
              <span className="sr-only">Edit</span>
            </th>
            {columns.map((column) => (
              <SortHeading key={column.sort} column={column} {...sorting} />
            ))}
          </tr>
        </thead>
        {chunkEntries(entries).map((chunk) => (
          <TableChunk key={chunk.start} chunk={chunk}>
            {chunk.entries.map((entry) => (
              <TableRow
                key={entry.id}
                entry={entry}
                columns={columns}
                onSelect={onSelect}
                onEdit={onEdit}
                highlighted={highlightedIds.has(entry.id)}
                selected={entry.id === selectedId}
              />
            ))}
          </TableChunk>
        ))}
      </table>
    </div>
  );
}

function SortHeading({ column, sort, descending, onSort }: TableSort & { column: TableColumn }) {
  const isSorted = column.sort === sort;
  return (
    <th
      scope="col"
      aria-sort={isSorted ? (descending ? "descending" : "ascending") : undefined}
      className="whitespace-nowrap px-0.5 py-1"
    >
      <button
        type="button"
        onClick={() => onSort(column.sort)}
        className={cn(
          "focus-ring flex min-h-8 w-full items-center gap-1 rounded px-1.5 text-xs font-semibold hover:bg-surface-raised hover:text-surface-foreground",
          isSorted ? "text-surface-foreground" : "text-muted-foreground",
          column.isNumeric && "justify-end",
        )}
      >
        {column.label}
        {/* Takes its space when hidden too, so sorting never shifts the columns. */}
        <ChevronDown
          aria-hidden="true"
          className={cn("h-3.5 w-3.5 shrink-0", !isSorted && "invisible", !descending && "rotate-180")}
        />
      </button>
    </th>
  );
}

/** Rows that hold their space until they're near the screen. */
function TableChunk({ chunk, children }: { chunk: EntryChunk; children: ReactElement[] }) {
  const { chunkRef, revealed } = useChunkReveal<HTMLTableSectionElement>(chunk);

  return (
    <tbody ref={chunkRef} className="border-b border-border/40 last:border-0">
      {revealed
        ? children
        : chunk.entries.map(({ id }) => (
            <tr key={id} data-entry-id={id} aria-hidden="true" style={{ height: ROW_HEIGHT }} />
          ))}
    </tbody>
  );
}

interface TableRowProps extends Pick<CatalogTableProps, "onSelect" | "onEdit"> {
  entry: CatalogEntry;
  columns: TableColumn[];
  highlighted: boolean;
  selected: boolean;
}

function TableRow({ entry, columns, onSelect, onEdit, highlighted, selected }: TableRowProps) {
  return (
    <tr
      data-entry-id={entry.id}
      onClick={() => onSelect(entry)}
      className={cn(
        ROW_STATES,
        (highlighted || selected) && "bg-accent-muted hover:bg-accent-muted",
      )}
    >
      <td className={cn("py-0.5 pl-1.5 align-top", selected && SELECTED_EDGE)}>
        <button
          type="button"
          onClick={(event) => {
            // The row's own click handler would only open it.
            event.stopPropagation();
            onEdit(entry);
          }}
          aria-label={`Edit ${getDisplayTitle(entry)}`}
          title="Edit"
          className="focus-ring flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:text-accent"
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </button>
      </td>
      {columns.map((column) => (
        <td
          key={column.sort}
          className={cn(
            "px-2 py-2 align-top text-muted-foreground",
            column.isNumeric && "pr-6 text-right tabular-nums",
            !column.canWrap && "whitespace-nowrap",
          )}
        >
          {column.isName ? (
            <>
              <NameButton entry={entry} text={column.read(entry)[0]!} selected={selected} onSelect={onSelect} />
              {entry.seriesNumber && <span className="block">{entry.seriesNumber}</span>}
            </>
          ) : (
            <CellLines lines={column.read(entry)} />
          )}
        </td>
      ))}
    </tr>
  );
}

interface NameButtonProps {
  entry: CatalogEntry;
  text: string;
  selected: boolean;
  onSelect: (entry: CatalogEntry) => void;
}

/** The title is the button, so the table stays a real one for screen readers while the whole row is clickable. */
function NameButton({ entry, text, selected, onSelect }: NameButtonProps) {
  const title = getDisplayTitle(entry);
  return (
    <button
      type="button"
      onClick={(event) => {
        // The row's own click handler opens it too.
        event.stopPropagation();
        onSelect(entry);
      }}
      // Many issues share a series, so that alone wouldn't say which one this opens.
      aria-label={text === title ? undefined : `${text}, ${title}`}
      aria-current={selected || undefined}
      className={ROW_TITLE}
    >
      {text}
    </button>
  );
}

function CellLines({ lines }: { lines: (string | null)[] }) {
  if (lines.every((line) => !line)) return <span className="sr-only">Unknown</span>;
  // Copies that differ stay level across the row, so a blank one keeps its line.
  return lines.map((line, index) => (
    <span key={index} className={cn(lines.length > 1 ? "block whitespace-nowrap" : "line-clamp-2")}>
      {line || "\u00a0"}
    </span>
  ));
}

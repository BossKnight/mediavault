import type { ReactElement } from "react";
import { ChevronDown, Pencil } from "@/components/ui/icons";
import { chunkEntries, useChunkReveal, type EntryChunk } from "@/features/catalog/use-entry-chunks";
import { ROW_STATES, ROW_TITLE, SELECTED_EDGE } from "@/features/catalog/row-styles";
import { tableColumns, type TableColumn } from "@/lib/table-columns";
import { cn } from "@/lib/utils";
import { getDisplayTitle, type CatalogEntry, type CatalogSort, type MediaType } from "@/types/media";

// A row with one line in every cell, and each line more, in pixels. Jumping to
// a letter relies on both matching the real rows.
const ROW_HEIGHT = 37;
const LINE_HEIGHT = 20;

// Left to itself the browser gives long publishers and formats more room than
// titles, so each fact gets only what it needs and the title takes the rest.
const BOOK_WIDTHS: Partial<Record<CatalogSort, string>> = {
  author: "w-[11%]",
  format: "w-[6.5rem]",
  pages: "w-[4.5rem]",
  publisher: "w-[13%]",
  released: "w-28",
  genre: "w-[12%]",
};

// Without an author column there's room for long formats and genres on one line,
// which wins back the height that the author headings take.
const BY_AUTHOR_WIDTHS: typeof BOOK_WIDTHS = {
  ...BOOK_WIDTHS,
  format: "w-[6.5rem] xl:w-40",
  publisher: "w-[13%] xl:w-[15%]",
  genre: "w-[12%] xl:w-[19%]",
};

// Below `lg` the table scrolls sideways, so the title stays put to say whose
// facts these are. It needs a solid background, because the others pass under it.
const PINNED_NAME = "max-lg:sticky max-lg:left-0 max-lg:z-10 max-lg:shadow-[1px_0_0_hsl(var(--border)/0.4)]";

// Keeps a row that's scrolled to, or reached by keyboard, clear of the headings.
const BELOW_HEADINGS = "lg:scroll-mt-14";

export interface TableSort {
  sort: CatalogSort;
  descending: boolean;
  // Sorts by a column, or turns its order around when it's the one in use.
  onSort: (sort: CatalogSort) => void;
}

const AUTHOR_COLUMN = { sort: "author", label: "Author" } as const;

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
  const isBooks = mediaType === "BOOK";
  // Sorted by author, a heading above each author's books names them once, so
  // their column would only repeat it.
  const isByAuthor = isBooks && sorting.sort === "author";
  const widths = isByAuthor ? BY_AUTHOR_WIDTHS : BOOK_WIDTHS;
  const columns = tableColumns(mediaType).filter(({ sort }) => !(isByAuthor && sort === "author"));

  return (
    // Positioned, so that text only screen readers see scrolls with it rather than widening the page.
    // Headings can't stick to the window from inside a box that scrolls, so where the table fits it's only clipped.
    <div className="relative overflow-x-auto rounded-card [contain:inline-size] border border-border bg-surface lg:overflow-clip">
      <table className={cn("w-full text-left text-sm", isBooks && "table-fixed max-lg:min-w-[57rem]", isByAuthor && "max-lg:min-w-[50rem]")}>
        <caption className="sr-only">Your vault</caption>
        {/* The line under it is a shadow, because a table's borders don't move with a sticky heading. */}
        <thead className="relative z-10 shadow-[0_1px_0_hsl(var(--border)/0.4)] lg:sticky lg:top-0">
          <tr>
            <th scope="col" className="w-10 bg-surface">
              <span className="sr-only">Edit</span>
            </th>
            {columns.map((column) => (
              <th
                key={column.sort}
                scope="col"
                aria-sort={column.sort === sorting.sort ? (sorting.descending ? "descending" : "ascending") : undefined}
                className={cn(
                  "bg-surface px-0.5 py-1",
                  (isBooks && widths[column.sort]) || "whitespace-nowrap",
                  column.isName && PINNED_NAME,
                )}
              >
                <span className="flex">
                  {/* With no column of its own, the author order is still turned around from here. */}
                  {isByAuthor && column.isName && <SortButton column={AUTHOR_COLUMN} {...sorting} />}
                  <SortButton column={column} {...sorting} />
                </span>
              </th>
            ))}
          </tr>
        </thead>
        {chunkEntries(entries, isByAuthor ? "author" : null).map((chunk) => (
          <TableChunk key={chunk.start} chunk={chunk} columns={columns}>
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

interface SortButtonProps extends TableSort {
  column: Pick<TableColumn, "sort" | "label" | "isNumeric">;
}

function SortButton({ column, sort, descending, onSort }: SortButtonProps) {
  const isSorted = column.sort === sort;
  return (
    <button
      type="button"
      onClick={() => onSort(column.sort)}
      className={cn(
        "group/heading focus-ring flex min-h-8 items-center gap-1 rounded px-1.5 text-left text-xs font-semibold hover:bg-surface-raised hover:text-surface-foreground",
        isSorted ? "text-surface-foreground" : "text-muted-foreground",
        column.sort !== "author" && "flex-1",
        column.isNumeric && "justify-end",
      )}
    >
      {column.label}
      {/* Takes its space when hidden too, so sorting never shifts the columns. Pointing at a heading shows that it sorts. */}
      <ChevronDown
        aria-hidden="true"
        className={cn("h-3.5 w-3.5 shrink-0", !isSorted && "invisible group-hover/heading:visible group-focus-visible/heading:visible", !(isSorted && descending) && "rotate-180")}
      />
    </button>
  );
}

/** The height of a row whose title fits on one line: a line for each copy that differs, or for a series number. */
function rowHeight(entry: CatalogEntry, columns: TableColumn[]): number {
  const lineCounts = columns.map((column) => column.read(entry).length);
  return ROW_HEIGHT + LINE_HEIGHT * (Math.max(entry.seriesNumber ? 2 : 1, ...lineCounts) - 1);
}

interface TableChunkProps {
  chunk: EntryChunk;
  columns: TableColumn[];
  children: ReactElement[];
}

/** Rows that hold their space until they're near the screen. */
function TableChunk({ chunk, columns, children }: TableChunkProps) {
  const { chunkRef, revealed } = useChunkReveal<HTMLTableSectionElement>(chunk);

  return (
    <tbody ref={chunkRef} className="border-b border-border/40 last:border-0">
      {chunk.heading && (
        <tr className="border-b border-border/40 bg-surface-raised">
          <th scope="rowgroup" colSpan={columns.length + 1} className="px-3.5 py-2 font-semibold text-surface-foreground">
            {/* Stays on screen where the table scrolls sideways. */}
            <span className="sticky left-3.5">{chunk.heading}</span>
          </th>
        </tr>
      )}
      {revealed
        ? children
        : chunk.entries.map((entry) => (
            <tr
              key={entry.id}
              data-entry-id={entry.id}
              aria-hidden="true"
              className={BELOW_HEADINGS}
              style={{ height: rowHeight(entry, columns) }}
            />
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
        BELOW_HEADINGS,
        "bg-surface",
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
          className="focus-ring flex h-8 w-8 scroll-mt-14 items-center justify-center rounded text-muted-foreground hover:text-accent"
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </button>
      </td>
      {columns.map((column) => (
        <td
          key={column.sort}
          className={cn(
            // Small text on the title's line height, so every column starts level with it.
            "px-2 py-2 align-top text-muted-foreground",
            !column.isName && "text-xs leading-5",
            column.isNumeric && "pr-6 text-right tabular-nums",
            !column.canWrap && "whitespace-nowrap",
            column.isName && cn(PINNED_NAME, "max-lg:bg-inherit"),
          )}
        >
          {column.isName ? (
            <>
              <NameButton entry={entry} text={column.read(entry)[0]!} selected={selected} onSelect={onSelect} />
              {entry.seriesNumber && <span className="block text-xs leading-5">{entry.seriesNumber}</span>}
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
      className={cn(ROW_TITLE, BELOW_HEADINGS)}
    >
      {text}
    </button>
  );
}

function CellLines({ lines }: { lines: (string | null)[] }) {
  if (lines.every((line) => !line)) return <span className="sr-only">Unknown</span>;
  // Copies that differ stay level across the row, so a blank one keeps its line.
  return lines.map((line, index) => (
    <span key={index} className={cn(lines.length > 1 ? "block truncate" : "line-clamp-2")}>
      {line || "\u00a0"}
    </span>
  ));
}

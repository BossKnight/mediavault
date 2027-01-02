import type { RefObject } from "react";
import type { EntrySiblings } from "@/features/catalog/entry-edit-dialog";
import { LazyDetailsDrawer, LazyEntryDetail } from "@/features/catalog/lazy-modals";
import type { DetailsDisplay } from "@/features/catalog/use-entry-selection";
import type { CatalogEntry } from "@/types/media";

interface DetailsPaneProps {
  ref: RefObject<HTMLElement | null>;
  entry: CatalogEntry | null;
  display: DetailsDisplay;
  onUpdated: (entry: CatalogEntry) => void;
  onDeleted: () => void;
  // Editing starts on `entry`, so the pane must stay on it as the list changes.
  onEdit: (entry: CatalogEntry) => void;
  siblings: EntrySiblings;
  // Editing ended on another entry of the list.
  onShowEntry: (entry: CatalogEntry) => void;
  // The entry that editing ended on, until another is opened.
  editedId: string | null;
  // The entry to open in Edit, and how many times that was asked for.
  editRequest: { id: string; count: number };
  // Whether the page keeps a column free for the pane on wide screens.
  hasOwnColumn: boolean;
  // Closes the drawer.
  onClose: () => void;
}

/** The chosen entry's details on the web: beside the list where there's room, over it where there isn't. */
export function DetailsPane({
  ref,
  entry,
  display,
  onUpdated,
  onDeleted,
  onEdit,
  siblings,
  onShowEntry,
  editedId,
  editRequest,
  hasOwnColumn,
  onClose,
}: DetailsPaneProps) {
  const detail = entry && display !== "page" && (
    <LazyEntryDetail
      // Asking to edit the entry already shown starts it over in Edit.
      key={`${entry.id}-${editRequest.count}`}
      startsInEdit={entry.id === editRequest.id}
      entry={entry}
      headingLevel="h2"
      onUpdated={onUpdated}
      onDeleted={onDeleted}
      onEdit={() => onEdit(entry)}
      siblings={siblings}
      onShowEntry={onShowEntry}
      focusEditButton={entry.id === editedId}
    />
  );

  return (
    <>
      {hasOwnColumn && (
        <aside
          ref={ref}
          tabIndex={-1}
          aria-label="Details"
          className="focus-ring sticky top-6 hidden max-h-[calc(100vh-3rem)] min-h-96 self-start overflow-y-auto rounded-card border border-border bg-surface p-5 pb-20 xl:block"
        >
          {display === "pane" && detail}
          {!entry && <p className="py-32 text-center text-sm text-muted-foreground">Details of the title you choose appear here.</p>}
        </aside>
      )}
      {display === "drawer" && entry && <LazyDetailsDrawer onClose={onClose}>{detail}</LazyDetailsDrawer>}
    </>
  );
}

import Link from "next/link";
import type { RefObject } from "react";
import { LazyEntryDetail } from "@/features/catalog/lazy-modals";
import { itemHref } from "@/lib/catalog-params";
import type { CatalogEntry } from "@/types/media";

interface DetailsPaneProps {
  ref: RefObject<HTMLElement | null>;
  entry: CatalogEntry | null;
  onUpdated: (entry: CatalogEntry) => void;
  onDeleted: () => void;
  // Editing starts on `entry`, so the pane must stay on it as the list changes.
  onEdit: (entry: CatalogEntry) => void;
  onUnsavedChange: (unsaved: boolean) => void;
}

/** The third pane on wide screens: the chosen entry's details beside the list. */
export function DetailsPane({ ref, entry, onUpdated, onDeleted, onEdit, onUnsavedChange }: DetailsPaneProps) {
  return (
    <aside
      ref={ref}
      tabIndex={-1}
      aria-label="Details"
      className="focus-ring sticky top-6 hidden max-h-[calc(100vh-3rem)] min-h-96 self-start overflow-y-auto rounded-card border border-border bg-surface p-5 xl:block"
    >
      {entry && (
        <LazyEntryDetail
          key={entry.id}
          entry={entry}
          headingLevel="h2"
          onUpdated={onUpdated}
          onDeleted={onDeleted}
          onEdit={() => onEdit(entry)}
          onUnsavedChange={onUnsavedChange}
        >
          <Link
            href={itemHref(entry.id)}
            prefetch={false}
            className="focus-ring inline-flex h-8 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-surface-raised hover:text-foreground"
          >
            Open full page
          </Link>
        </LazyEntryDetail>
      )}
    </aside>
  );
}

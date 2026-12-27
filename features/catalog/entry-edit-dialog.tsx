"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { StepDirection } from "@/features/catalog/step-buttons";
import { TabbedEditForm } from "@/features/catalog/tabbed-edit-form";
import type { EditTab } from "@/features/catalog/use-edit-tabs";
import { getDisplayTitle, type CatalogEntry } from "@/types/media";

/** The list an entry was opened from, as far as it's loaded. */
export interface EntrySiblings {
  entries: CatalogEntry[];
  loadMore: () => void;
}

interface EntryEditDialogProps {
  entry: CatalogEntry;
  siblings?: EntrySiblings;
  onSaved: (entry: CatalogEntry) => void;
  onDeleted: () => void;
  // Receives the entry that was showing, which Previous and Next change.
  onClose: (shown: CatalogEntry) => void;
}

/** Edits an entry in tabs, and moves through its list without closing. */
export function EntryEditDialog({ entry, siblings, onSaved, onDeleted, onClose }: EntryEditDialogProps) {
  const [shown, setShown] = useState(entry);
  const [tab, setTab] = useState<EditTab>("main");
  const [steppedBy, setSteppedBy] = useState<StepDirection | null>(null);
  const hasUnsavedEdits = useRef(false);

  const entries = siblings?.entries ?? [];
  const index = entries.findIndex(({ id }) => id === shown.id);
  const neighbors = { previous: entries[index - 1], next: entries[index + 1] };
  const isNearEnd = index >= 0 && index >= entries.length - 2;
  const loadMore = siblings?.loadMore;

  useEffect(() => {
    if (isNearEnd) loadMore?.();
    // `loadMore` is new on every render; one request per stretch of entries is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNearEnd, entries.length]);

  const handleUnsavedChange = useCallback((unsaved: boolean) => {
    hasUnsavedEdits.current = unsaved;
  }, []);

  const canDiscard = () => !hasUnsavedEdits.current || window.confirm("Discard your unsaved changes?");

  function step(direction: StepDirection) {
    const neighbor = neighbors[direction];
    if (!neighbor || !canDiscard()) return;
    // The list can still be loading what was last saved to the entry this opened on.
    setShown(neighbor.id === entry.id ? entry : neighbor);
    setSteppedBy(direction);
  }

  function close() {
    if (canDiscard()) onClose(shown);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent
        title={`Edit ${getDisplayTitle(shown)}`}
        aria-describedby={undefined}
        className="flex h-dvh max-h-none w-screen max-w-none flex-col overflow-hidden rounded-none border-0 p-4 sm:h-[46rem] sm:max-h-[90vh] sm:w-[calc(100vw-2rem)] sm:max-w-4xl sm:rounded-card sm:border sm:p-6"
      >
        <p role="status" className="sr-only">
          {steppedBy && `Editing ${getDisplayTitle(shown)}`}
        </p>
        <TabbedEditForm
          key={shown.id}
          entry={shown}
          tab={tab}
          onTabChange={setTab}
          steps={
            index >= 0
              ? { canStep: { previous: Boolean(neighbors.previous), next: Boolean(neighbors.next) }, onStep: step }
              : null
          }
          steppedBy={steppedBy}
          onSaved={onSaved}
          onDeleted={onDeleted}
          onCancel={close}
          onUnsavedChange={handleUnsavedChange}
        />
      </DialogContent>
    </Dialog>
  );
}

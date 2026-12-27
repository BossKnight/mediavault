"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { EntryOverview } from "@/features/catalog/entry-overview";
import type { EntrySiblings } from "@/features/catalog/entry-edit-dialog";
import { RefreshDetailsButton } from "@/features/catalog/refresh-details-button";
import type { CatalogEntry, MediaType } from "@/types/media";

// The form pulls in Radix Select and floating-ui, which reading doesn't need.
const loadEditForm = () => import("@/features/catalog/entry-edit-form");
const EntryEditForm = dynamic(() => loadEditForm().then((mod) => mod.EntryEditForm), {
  ssr: false,
  loading: () => <p className="text-sm text-muted-foreground">Loading...</p>,
});

const loadEditDialog = () => import("@/features/catalog/entry-edit-dialog");
const EntryEditDialog = dynamic(() => loadEditDialog().then((mod) => mod.EntryEditDialog), { ssr: false });

const opensEditDialog = (mediaType: MediaType) => mediaType === "GAME" || mediaType === "BOOK";

export interface EntryDetailProps {
  entry: CatalogEntry;
  headingLevel: "h1" | "h2";
  onUpdated: (entry: CatalogEntry) => void;
  onDeleted: () => void;
  onEdit?: () => void;
  onUnsavedChange?: (unsaved: boolean) => void;
  // The list this entry is in, so the edit dialog can move through it.
  siblings?: EntrySiblings;
  // Called when the edit dialog ends on another entry of that list.
  onShowEntry?: (entry: CatalogEntry) => void;
  // Set when editing just ended on this entry, so its Edit button takes the focus.
  focusEditButton?: boolean;
  // Opens Edit straight away.
  startsInEdit?: boolean;
}

/** One entry: its details to read, or the form to edit them. Give it `key={entry.id}`. */
export function EntryDetail({
  entry,
  headingLevel,
  onUpdated,
  onDeleted,
  onEdit,
  onUnsavedChange,
  siblings,
  onShowEntry,
  focusEditButton = false,
  startsInEdit = false,
}: EntryDetailProps) {
  const [editing, setEditing] = useState(startsInEdit);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(focusEditButton);
  const hasEditDialog = opensEditDialog(entry.mediaItem.mediaType);
  const preloadEditing = () => void (hasEditDialog ? loadEditDialog() : loadEditForm());

  // Closing the form removes the button that had focus.
  useEffect(() => {
    if (editing || !returnFocus.current) return;
    returnFocus.current = false;
    editButtonRef.current?.focus();
  }, [editing]);

  function startEditing() {
    setEditing(true);
    onEdit?.();
  }

  function stopEditing() {
    returnFocus.current = true;
    setEditing(false);
  }

  function handleSaved(saved: CatalogEntry) {
    stopEditing();
    if (saved.id !== entry.id) onShowEntry?.(saved);
    onUpdated(saved);
  }

  function closeDialog(shown: CatalogEntry) {
    stopEditing();
    if (shown.id !== entry.id) onShowEntry?.(shown);
  }

  if (editing && !hasEditDialog) {
    return (
      <EntryEditForm
        entry={entry}
        onSaved={handleSaved}
        onDeleted={onDeleted}
        onCancel={stopEditing}
        onUnsavedChange={onUnsavedChange}
      />
    );
  }

  return (
    <>
      <EntryOverview
        entry={entry}
        headingLevel={headingLevel}
        actions={
          <>
            <Button
              ref={editButtonRef}
              size="sm"
              onPointerEnter={preloadEditing}
              onFocus={preloadEditing}
              onClick={startEditing}
            >
              Edit
            </Button>
            {entry.mediaItem.source !== "MANUAL" && (
              <RefreshDetailsButton entryId={entry.id} onRefreshed={onUpdated} />
            )}
          </>
        }
      />
      {editing && (
        <EntryEditDialog
          entry={entry}
          siblings={siblings}
          onSaved={handleSaved}
          onDeleted={onDeleted}
          onClose={closeDialog}
        />
      )}
    </>
  );
}

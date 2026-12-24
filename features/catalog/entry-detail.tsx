"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { EntryOverview } from "@/features/catalog/entry-overview";
import { RefreshDetailsButton } from "@/features/catalog/refresh-details-button";
import type { CatalogEntry } from "@/types/media";

// The form pulls in Radix Select and floating-ui, which reading doesn't need.
const loadEditForm = () => import("@/features/catalog/entry-edit-form");
const EntryEditForm = dynamic(() => loadEditForm().then((mod) => mod.EntryEditForm), {
  ssr: false,
  loading: () => <p className="text-sm text-muted-foreground">Loading...</p>,
});

export interface EntryDetailProps {
  entry: CatalogEntry;
  headingLevel: "h1" | "h2";
  onUpdated: (entry: CatalogEntry) => void;
  onDeleted: () => void;
  onEdit?: () => void;
  onUnsavedChange?: (unsaved: boolean) => void;
  // More buttons beside Edit.
  children?: ReactNode;
}

/** One entry: its details to read, or the form to edit them. Give it `key={entry.id}`. */
export function EntryDetail({
  entry,
  headingLevel,
  onUpdated,
  onDeleted,
  onEdit,
  onUnsavedChange,
  children,
}: EntryDetailProps) {
  const [editing, setEditing] = useState(false);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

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

  if (editing) {
    return (
      <EntryEditForm
        entry={entry}
        onSaved={(saved) => {
          stopEditing();
          onUpdated(saved);
        }}
        onDeleted={onDeleted}
        onCancel={stopEditing}
        onUnsavedChange={onUnsavedChange}
      />
    );
  }

  return (
    <EntryOverview
      entry={entry}
      headingLevel={headingLevel}
      actions={
        <>
          <Button
            ref={editButtonRef}
            size="sm"
            onPointerEnter={() => void loadEditForm()}
            onFocus={() => void loadEditForm()}
            onClick={startEditing}
          >
            Edit
          </Button>
          <RefreshDetailsButton entryId={entry.id} onRefreshed={onUpdated} />
          {children}
        </>
      }
    />
  );
}

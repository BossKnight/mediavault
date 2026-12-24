import { useEffect, useState } from "react";
import { deleteEntry, saveEntry, type EntryChanges } from "@/features/catalog/entry-requests";
import type { CopyFields } from "@/lib/copies";
import type { CatalogEntry } from "@/types/media";

interface EntryFormOptions {
  entry: CatalogEntry;
  onSaved: (entry: CatalogEntry) => void;
  onDeleted: () => void;
  // Reports whether closing the form now would lose anything.
  onUnsavedChange?: (unsaved: boolean) => void;
}

function readFields(entry: CatalogEntry) {
  return {
    ownership: entry.ownership,
    status: entry.status,
    rating: entry.rating,
    reviewNotes: entry.reviewNotes ?? "",
    titleOverride: entry.titleOverride ?? "",
    coverUrlOverride: entry.coverUrlOverride ?? "",
  };
}

type EntryFields = ReturnType<typeof readFields>;

// Every field is sent together, so switching lists never discards edits. The
// owned-only ones are hidden for a wishlist item but still sent, so they
// survive a later move back.
function toChanges(fields: EntryFields, copies: CopyFields[] | null): EntryChanges {
  return {
    ...fields,
    reviewNotes: fields.reviewNotes.trim() || null,
    titleOverride: fields.titleOverride.trim() || null,
    coverUrlOverride: fields.coverUrlOverride.trim() || null,
    ...(copies && { copies }),
  };
}

/** The state of an entry's edit form, saving it and removing the entry. */
export function useEntryForm({ entry, onSaved, onDeleted, onUnsavedChange }: EntryFormOptions) {
  const [initialFields] = useState(() => readFields(entry));
  const [fields, setFields] = useState(initialFields);
  const [editedCopies, setEditedCopies] = useState<CopyFields[] | null>(null);
  const [pending, setPending] = useState<"save" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const unsaved =
    editedCopies !== null ||
    (Object.keys(fields) as (keyof EntryFields)[]).some((key) => fields[key] !== initialFields[key]);

  useEffect(() => {
    onUnsavedChange?.(unsaved);
    return () => onUnsavedChange?.(false);
  }, [unsaved, onUnsavedChange]);

  async function save() {
    setPending("save");
    setError(null);
    const result = await saveEntry(entry.id, toChanges(fields, editedCopies));
    setPending(null);
    if (result.error !== undefined) setError(result.error);
    else onSaved(result.entry);
  }

  async function remove() {
    setPending("delete");
    setError(null);
    const result = await deleteEntry(entry.id);
    setPending(null);
    if (result.error) setError(result.error);
    else onDeleted();
  }

  return {
    fields,
    setField: <Key extends keyof EntryFields>(key: Key, value: EntryFields[Key]) =>
      setFields((current) => ({ ...current, [key]: value })),
    copies: editedCopies ?? entry.copies,
    setCopies: setEditedCopies,
    pending,
    error,
    save,
    remove,
  };
}

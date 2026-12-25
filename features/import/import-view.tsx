"use client";

import { ImportListForm } from "@/features/import/import-list-form";
import { ImportReview } from "@/features/import/import-review";
import { useImport } from "@/features/import/use-import";

/** Adds a list of titles to the vault: give the list, check its matches, then add them. */
export function ImportView() {
  const importer = useImport();

  if (importer.items.length === 0) return <ImportListForm onStart={importer.start} />;
  return <ImportReview importer={importer} />;
}

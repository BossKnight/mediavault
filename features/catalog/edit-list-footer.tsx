import { OwnershipField } from "@/features/catalog/ownership-field";
import { RemoveEntry } from "@/features/catalog/remove-entry";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { LIST_NAMES } from "@/lib/added-notice";
import type { CatalogEntry } from "@/types/media";

interface EditListFooterProps {
  entry: CatalogEntry;
  form: EntryForm;
}

/** Which list the entry is on, and taking it off. */
export function EditListFooter({ entry, form: { fields, setField, pending, remove } }: EditListFooterProps) {
  return (
    <div className="flex flex-col gap-4 border-t border-border pt-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="sm:w-72">
        <OwnershipField
          value={fields.ownership}
          saved={entry.ownership}
          disabled={pending !== null}
          onChange={(ownership) => setField("ownership", ownership)}
        />
      </div>
      <RemoveEntry list={LIST_NAMES[entry.ownership]} removing={pending === "delete"} onRemove={remove} />
    </div>
  );
}

import { FormField } from "@/components/ui/form-field";
import { ListInput } from "@/components/ui/list-input";
import { BookKindField } from "@/features/catalog/book-kind-field";
import { CopyListDetails } from "@/features/catalog/copy-list";
import { SeriesFields } from "@/features/catalog/series-fields";
import type { CopyRows } from "@/features/catalog/use-copy-rows";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { MAX_EDITION_LENGTH, MAX_NAMES, MAX_NAME_LENGTH, type CatalogEntry } from "@/types/media";

interface EditBookDetailsTabProps {
  entry: CatalogEntry;
  form: EntryForm;
  copyRows: CopyRows;
}

/** The book's series and category, and the edition and translators of each copy. */
export function EditBookDetailsTab({ entry, form, copyRows }: EditBookDetailsTabProps) {
  const { fields, setField, pending } = form;

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-5">
        <SeriesFields
          entry={entry}
          series={fields.series}
          position={fields.seriesPosition}
          hasSortTitle={fields.sortTitle.trim() !== ""}
          onSeriesChange={(series) => setField("series", series)}
          onPositionChange={(position) => setField("seriesPosition", position)}
        />
        <BookKindField
          automatic={entry.mediaItem.bookKind ?? null}
          value={fields.bookKindOverride}
          disabled={pending !== null}
          onChange={(kind) => setField("bookKindOverride", kind)}
        />
      </div>
      {fields.ownership === "OWNED" && (
        <CopyListDetails {...copyRows}>
          {(copy, change) => (
            <>
              <FormField
                label="Edition"
                value={copy.edition ?? ""}
                maxLength={MAX_EDITION_LENGTH}
                placeholder="e.g. First edition"
                onChange={(event) => change({ ...copy, edition: event.target.value || null })}
              />
              <ListInput
                label="Translators"
                placeholder="Add a translator"
                values={copy.translators ?? []}
                maxItems={MAX_NAMES}
                maxLength={MAX_NAME_LENGTH}
                onChange={(translators) => change({ ...copy, translators })}
              />
            </>
          )}
        </CopyListDetails>
      )}
    </div>
  );
}

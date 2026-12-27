import { CorrectedField } from "@/features/catalog/corrected-field";
import { EditListFooter } from "@/features/catalog/edit-list-footer";
import { ScreenFactFields, ScreenListFields, ScreenTitleFields } from "@/features/catalog/screen-detail-fields";
import { SortingFields } from "@/features/catalog/sorting-fields";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { MAX_TITLE_LENGTH, type CatalogEntry } from "@/types/media";

interface EditScreenMainTabProps {
  entry: CatalogEntry;
  form: EntryForm;
}

/** What the movie or TV show is, and which list it's on. */
export function EditScreenMainTab({ entry, form }: EditScreenMainTabProps) {
  const { fields, setField } = form;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <CorrectedField
            label="Title"
            value={fields.titleOverride}
            automatic={entry.mediaItem.title}
            maxLength={MAX_TITLE_LENGTH}
            onChange={(title) => setField("titleOverride", title)}
          />
          <SortingFields entry={entry} form={form} />
          <ScreenTitleFields entry={entry} fields={fields} setField={setField} />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <ScreenFactFields entry={entry} fields={fields} setField={setField} />
          <ScreenListFields entry={entry} fields={fields} setField={setField} />
        </div>
      </div>
      <EditListFooter entry={entry} form={form} />
    </div>
  );
}

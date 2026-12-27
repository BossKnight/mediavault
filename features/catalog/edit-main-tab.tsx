import { CorrectedField } from "@/features/catalog/corrected-field";
import { EditListFooter } from "@/features/catalog/edit-list-footer";
import { GameDetailFields } from "@/features/catalog/game-detail-fields";
import { OwnedCopies } from "@/features/catalog/owned-copies";
import { PlatformSelect } from "@/features/catalog/platform-select";
import { SortingFields } from "@/features/catalog/sorting-fields";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { MAX_TITLE_LENGTH, type CatalogEntry } from "@/types/media";

interface EditMainTabProps {
  entry: CatalogEntry;
  form: EntryForm;
}

/** What the game is, and the copies owned or wanted. */
export function EditMainTab({ entry, form }: EditMainTabProps) {
  const { fields, setField } = form;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <CorrectedField
            label="Title"
            value={fields.titleOverride}
            automatic={entry.mediaItem.title}
            maxLength={MAX_TITLE_LENGTH}
            onChange={(title) => setField("titleOverride", title)}
          />
          <SortingFields entry={entry} form={form} />
          <GameDetailFields entry={entry} fields={fields} setField={setField} />
        </div>
        <div className="min-w-0">
          {fields.ownership === "OWNED" ? (
            <OwnedCopies
              mediaItem={entry.mediaItem}
              copies={form.copies}
              seasonsNeedReview={entry.seasonsNeedReview}
              onChange={form.setCopies}
              hasGameDetails
            />
          ) : (
            <PlatformSelect
              label="Platform you want"
              value={fields.wantedFormat}
              onChange={(platform) => setField("wantedFormat", platform)}
            />
          )}
        </div>
      </div>
      <EditListFooter entry={entry} form={form} />
    </div>
  );
}

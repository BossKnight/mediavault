import { CorrectedField } from "@/features/catalog/corrected-field";
import { GameDetailFields } from "@/features/catalog/game-detail-fields";
import { OwnedCopies } from "@/features/catalog/owned-copies";
import { OwnershipField } from "@/features/catalog/ownership-field";
import { PlatformSelect } from "@/features/catalog/platform-select";
import { RemoveEntry } from "@/features/catalog/remove-entry";
import { SeriesFields } from "@/features/catalog/series-fields";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { LIST_NAMES } from "@/lib/added-notice";
import { MAX_TITLE_LENGTH, type CatalogEntry } from "@/types/media";

interface EditMainTabProps {
  entry: CatalogEntry;
  form: EntryForm;
}

/** What the title is, and the copies owned or wanted. */
export function EditMainTab({ entry, form }: EditMainTabProps) {
  const { fields, setField, pending } = form;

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
          <SeriesFields
            entry={entry}
            series={fields.series}
            position={fields.seriesPosition}
            onSeriesChange={(series) => setField("series", series)}
            onPositionChange={(position) => setField("seriesPosition", position)}
            collapsible={false}
          />
          {entry.mediaItem.mediaType === "GAME" && (
            <GameDetailFields entry={entry} fields={fields} setField={setField} />
          )}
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
      <div className="flex flex-col gap-4 border-t border-border pt-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="sm:w-72">
          <OwnershipField
            value={fields.ownership}
            saved={entry.ownership}
            disabled={pending !== null}
            onChange={(ownership) => setField("ownership", ownership)}
          />
        </div>
        <RemoveEntry list={LIST_NAMES[entry.ownership]} removing={pending === "delete"} onRemove={form.remove} />
      </div>
    </div>
  );
}

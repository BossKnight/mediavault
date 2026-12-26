import { useState } from "react";
import { hasSeriesFields, SeriesFields } from "@/features/catalog/series-fields";
import { SortTitleField } from "@/features/catalog/sort-title-field";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import type { CatalogEntry } from "@/types/media";

interface SortingFieldsProps {
  entry: CatalogEntry;
  form: EntryForm;
}

/** What decides an entry's place in its list, for when the automatic one is wrong. */
export function SortingFields({ entry, form: { fields, setField } }: SortingFieldsProps) {
  return (
    <>
      <SortTitleField
        entryId={entry.id}
        value={fields.sortTitle}
        onChange={(sortTitle) => setField("sortTitle", sortTitle)}
      />
      {hasSeriesFields(entry.mediaItem.mediaType) && (
        <SeriesFields
          entry={entry}
          series={fields.series}
          position={fields.seriesPosition}
          hasSortTitle={fields.sortTitle.trim() !== ""}
          onSeriesChange={(series) => setField("series", series)}
          onPositionChange={(position) => setField("seriesPosition", position)}
        />
      )}
    </>
  );
}

/** The same fields behind a button, open from the start only when there's a correction to manage. */
export function CollapsibleSortingFields({ entry, form }: SortingFieldsProps) {
  const [open, setOpen] = useState(
    () => entry.sortTitle !== null || entry.seriesOverride !== null || entry.seriesPosition !== null,
  );

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="focus-ring self-start rounded text-xs font-medium text-accent hover:text-accent-hover"
      >
        {open ? "Hide sorting" : "Sorted in the wrong place? Fix it"}
      </button>
      {open && <SortingFields entry={entry} form={form} />}
    </div>
  );
}

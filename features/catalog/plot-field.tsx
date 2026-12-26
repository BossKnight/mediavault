import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { automaticFields } from "@/features/catalog/detail-fields";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { MAX_OVERVIEW_LENGTH, type CatalogEntry } from "@/types/media";

interface PlotFieldProps extends Pick<EntryForm, "fields" | "setField"> {
  entry: CatalogEntry;
  label: "Plot" | "Description";
  rows: number;
}

/** The plot, open to the user's own wording. */
export function PlotField({ entry, label, rows, fields, setField }: PlotFieldProps) {
  const automatic = automaticFields(entry).overview;

  return (
    <div className="flex flex-col items-start gap-3 text-sm">
      <label className="flex w-full flex-col gap-1.5">
        <span className="font-medium text-surface-foreground">{label}</span>
        <Textarea
          rows={rows}
          value={fields.overview}
          maxLength={MAX_OVERVIEW_LENGTH}
          onChange={(event) => setField("overview", event.target.value)}
        />
      </label>
      {automatic && fields.overview.trim() !== automatic.trim() && (
        <Button type="button" variant="secondary" size="sm" onClick={() => setField("overview", automatic)}>
          Reset to the original {label.toLowerCase()}
        </Button>
      )}
    </div>
  );
}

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
  return (
    <CorrectedPlot
      label={label}
      rows={rows}
      value={fields.overview}
      automatic={automaticFields(entry).overview}
      onChange={(overview) => setField("overview", overview)}
    />
  );
}

interface CorrectedPlotProps extends Pick<PlotFieldProps, "label" | "rows"> {
  value: string;
  // What the provider says.
  automatic: string;
  onChange: (value: string) => void;
}

/** The plot of a title, season or episode. */
export function CorrectedPlot({ label, rows, value, automatic, onChange }: CorrectedPlotProps) {
  return (
    <div className="flex flex-col items-start gap-3 text-sm">
      <label className="flex w-full flex-col gap-1.5">
        <span className="font-medium text-surface-foreground">{label}</span>
        <Textarea
          rows={rows}
          value={value}
          maxLength={MAX_OVERVIEW_LENGTH}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      {automatic && value.trim() !== automatic.trim() && (
        <Button type="button" variant="secondary" size="sm" onClick={() => onChange(automatic)}>
          Reset to the original {label.toLowerCase()}
        </Button>
      )}
    </div>
  );
}

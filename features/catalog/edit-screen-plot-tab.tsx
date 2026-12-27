import { Textarea } from "@/components/ui/textarea";
import { PlotField } from "@/features/catalog/plot-field";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { MAX_OUTLINE_LENGTH, type CatalogEntry } from "@/types/media";

interface EditScreenPlotTabProps {
  entry: CatalogEntry;
  form: EntryForm;
}

/** The plot of a movie or TV show, and the user's own short version of it. */
export function EditScreenPlotTab({ entry, form: { fields, setField } }: EditScreenPlotTabProps) {
  return (
    <div className="flex flex-col gap-5">
      <PlotField entry={entry} label="Plot" rows={9} fields={fields} setField={setField} />
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-surface-foreground">Outline</span>
        <Textarea
          rows={3}
          value={fields.outline}
          maxLength={MAX_OUTLINE_LENGTH}
          placeholder="The story in a sentence or two"
          onChange={(event) => setField("outline", event.target.value)}
        />
      </label>
    </div>
  );
}

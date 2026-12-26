import { StarRating } from "@/components/ui/star-rating";
import { Textarea } from "@/components/ui/textarea";
import type { EntryForm } from "@/features/catalog/use-entry-form";

/** The user's own rating and notes. */
export function EditPersonalTab({ fields, setField }: Pick<EntryForm, "fields" | "setField">) {
  return (
    <div className="flex flex-col gap-5 text-sm">
      <div className="flex flex-col gap-1.5">
        <span className="font-medium text-surface-foreground">Your rating</span>
        <StarRating value={fields.rating} onChange={(rating) => setField("rating", rating)} />
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="font-medium text-surface-foreground">Notes</span>
        <Textarea
          rows={8}
          value={fields.reviewNotes}
          onChange={(event) => setField("reviewNotes", event.target.value)}
        />
      </label>
    </div>
  );
}

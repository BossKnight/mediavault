"use client";

import { Button } from "@/components/ui/button";
import { Check } from "@/components/ui/icons";
import { describeSeasons } from "@/lib/seasons";
import { getStatusLabel, type CatalogEntry } from "@/types/media";

interface AddItemAddedStepProps {
  entry: CatalogEntry;
  message: string;
  onDone: () => void;
  onAddAnother: () => void;
}

/** The Add Item dialog's last step: what was saved, and the way to add more. */
export function AddItemAddedStep({ entry, message, onDone, onAddAnother }: AddItemAddedStepProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
          <Check className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="font-medium text-surface-foreground">{message}</p>
          {/* The status it starts in, and what was recorded with it.
              Wishlist items show neither, here or elsewhere. */}
          {entry.ownership === "OWNED" && (
            <p className="text-sm text-muted-foreground">
              {[
                getStatusLabel(entry.status, entry.mediaItem.mediaType),
                describeSeasons(entry.ownedSeasons ?? [], entry.completeSeries),
                entry.platforms.join(", "),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="secondary"
          onClick={onDone}
          className="w-full sm:w-auto"
        >
          Done
        </Button>
        {/* Keeps the media type, which is one click to change on search. */}
        <Button autoFocus onClick={onAddAnother} className="w-full sm:w-auto">
          Add another
        </Button>
      </div>
    </div>
  );
}

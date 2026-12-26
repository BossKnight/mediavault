"use client";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Check } from "@/components/ui/icons";
import { describeSeasons } from "@/lib/seasons";
import { describeVolumes, ownedVolumes } from "@/lib/volumes";
import { platformName, type CatalogEntry } from "@/types/media";

interface AddItemAddedStepProps {
  entry: CatalogEntry;
  message: string;
  // Why the user's photos of it weren't saved, if they weren't.
  photoError: string | null;
  onDone: () => void;
  onAddAnother: () => void;
}

/** The Add Item dialog's last step: what was saved, and the way to add more. */
export function AddItemAddedStep({ entry, message, photoError, onDone, onAddAnother }: AddItemAddedStepProps) {
  const details = [
    describeSeasons(entry.ownedSeasons ?? [], entry.completeSeries),
    describeVolumes(ownedVolumes(entry.copies ?? [])),
    entry.platforms.map(platformName).join(", "),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
          <Check className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="font-medium text-surface-foreground">{message}</p>
          {/* Wishlist items show no seasons, volumes or formats, here or elsewhere. */}
          {entry.ownership === "OWNED" && details && <p className="text-sm text-muted-foreground">{details}</p>}
        </div>
      </div>
      {photoError && (
        <ErrorMessage message={photoError}>
          <p className="text-sm text-muted-foreground">
            The item was added without all of your photos. Open it and choose Edit to add them.
          </p>
        </ErrorMessage>
      )}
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

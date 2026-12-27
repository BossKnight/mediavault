"use client";

import { useId } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { CopiesEditor } from "@/features/catalog/copies-editor";
import { BLANK_COPY } from "@/features/catalog/use-copy-rows";
import { CoverImage } from "@/features/catalog/cover-image";
import { SavedTitleNote } from "@/features/catalog/saved-title-note";
import { ManualItemFields } from "@/features/catalog/manual-item-fields";
import type { useItemSave } from "@/features/catalog/use-item-save";
import type { useNewItemPhotos } from "@/features/catalog/use-new-item-photos";
import { useComicCovers } from "@/features/catalog/use-comic-covers";
import { useReleasedVolumes } from "@/features/catalog/use-released-volumes";
import { useSeasonCount } from "@/features/catalog/use-season-count";
import { WantedFormatField } from "@/features/catalog/wanted-format-field";
import type { CopyFields } from "@/lib/copies";
import type { CatalogEntry, OwnershipStatus, UnifiedSearchResult } from "@/types/media";

const SAVE_LABELS: Record<OwnershipStatus, string> = {
  OWNED: "Add to vault",
  WISHLIST: "Add to wishlist",
};

interface AddItemConfirmStepProps {
  selected: UnifiedSearchResult;
  // For an item added by hand, whose details are typed here.
  onSelectedChange: (selected: UnifiedSearchResult) => void;
  photos: ReturnType<typeof useNewItemPhotos>;
  copies: CopyFields[];
  onCopiesChange: (copies: CopyFields[]) => void;
  save: ReturnType<typeof useItemSave>;
  primaryOwnership: OwnershipStatus;
  // Offered when a scan matched a book the user already has.
  onAddSeparately?: () => void;
  onOpenExisting?: (entry: CatalogEntry) => void;
  onBack: () => void;
}

/** The Add Item dialog's confirm step: the picked title, its copies, and where to save it. */
export function AddItemConfirmStep({
  selected,
  onSelectedChange,
  photos,
  copies,
  onCopiesChange,
  save,
  primaryOwnership,
  onAddSeparately,
  onOpenExisting,
  onBack,
}: AddItemConfirmStepProps) {
  const copiesHeadingId = useId();
  const seasonCount = useSeasonCount(selected);
  const releasedVolumes = useReleasedVolumes(selected);
  const covers = useComicCovers(selected);
  const secondaryOwnership: OwnershipStatus = primaryOwnership === "OWNED" ? "WISHLIST" : "OWNED";

  return (
    <div className="flex flex-col gap-4">
      {selected.source === "MANUAL" ? (
        <ManualItemFields item={selected} photos={photos} disabled={save.saving} onChange={onSelectedChange} />
      ) : (
        <PickedTitle selected={selected} coverUrl={copies[0]?.variantCoverUrl ?? selected.coverUrl} />
      )}

      {primaryOwnership === "WISHLIST" ? (
        <WantedFormatField
          mediaType={selected.mediaType}
          value={copies[0]?.format ?? null}
          availablePlatforms={selected.availablePlatforms}
          onChange={(format) => onCopiesChange([{ ...(copies[0] ?? BLANK_COPY), format }])}
        />
      ) : (
        <section aria-labelledby={copiesHeadingId} className="flex flex-col gap-3">
          <h3 id={copiesHeadingId} className="text-sm font-medium text-surface-foreground">
            Copies you own
          </h3>
          <CopiesEditor
            mediaType={selected.mediaType}
            initialCopies={copies}
            availablePlatforms={selected.availablePlatforms}
            seasonCount={seasonCount}
            releasedVolumes={releasedVolumes}
            covers={covers}
            onChange={onCopiesChange}
          />
        </section>
      )}

      {/* Said outright, so a wrong listing isn't saved unnoticed. */}
      {selected.knownFormat && copies[0]?.format === selected.knownFormat && (
        <p className="text-sm text-muted-foreground">
          {selected.knownFormat} was filled in from its listing or barcode. Change it if yours is different.
        </p>
      )}

      {save.error && (
        <ErrorMessage message={save.error} className="motion-safe:animate-rise">
          {save.existingEntry && (
            <div className="flex flex-wrap gap-2">
              {save.canAddCopy && (
                <Button size="sm" onClick={save.addCopy} {...save.buttonProps("COPY")}>
                  {selected.mediaType === "MANGA" ? "Add these volumes" : "Add as another copy"}
                </Button>
              )}
              {onOpenExisting && (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-disabled={save.saving || undefined}
                  onClick={() => save.existingEntry && onOpenExisting(save.existingEntry)}
                >
                  Open it
                </Button>
              )}
            </div>
          )}
        </ErrorMessage>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="secondary"
          onClick={onBack}
          // Not `disabled` while saving: that would pull focus off the
          // pressed button. These just ignore clicks until it's done.
          aria-disabled={save.saving || undefined}
          className="w-full sm:w-auto"
        >
          Back
        </Button>
        {onAddSeparately && (
          <Button
            variant="secondary"
            onClick={onAddSeparately}
            aria-disabled={save.saving || undefined}
            className="w-full sm:w-auto"
          >
            Add as a separate book
          </Button>
        )}
        {!selected.ownedEntryId && (
          <Button
            variant="secondary"
            onClick={() => save.save(secondaryOwnership)}
            className="w-full sm:w-auto"
            {...save.buttonProps(secondaryOwnership)}
          >
            {SAVE_LABELS[secondaryOwnership]}
          </Button>
        )}
        <Button
          onClick={() => save.save(primaryOwnership)}
          className="w-full sm:w-auto"
          {...save.buttonProps(primaryOwnership)}
        >
          {selected.ownedEntryId ? "Save to your copy" : SAVE_LABELS[primaryOwnership]}
        </Button>
      </div>
    </div>
  );
}

function PickedTitle({ selected, coverUrl }: { selected: UnifiedSearchResult; coverUrl: string | null }) {
  return (
    <div className="flex gap-4">
      <div className="relative h-32 w-[88px] shrink-0 overflow-hidden rounded-lg bg-surface-raised">
        {coverUrl && <CoverImage src={coverUrl} sizes="88px" className="object-cover" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-surface-foreground">{selected.title}</p>
        <p className="text-sm text-muted-foreground">
          {selected.releaseDate?.slice(0, 4) ?? "Unknown year"}
          {selected.creator ? ` · ${selected.creator}` : ""}
        </p>
        {selected.saved && !selected.ownedEntryId && <SavedTitleNote saved={selected.saved} />}
        {selected.genres.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {selected.genres.slice(0, 4).map((genre) => (
              <Badge key={genre}>{genre}</Badge>
            ))}
          </div>
        )}
        {selected.overview && (
          <p className="mt-2 line-clamp-3 text-xs text-muted-foreground">{selected.overview}</p>
        )}
      </div>
    </div>
  );
}

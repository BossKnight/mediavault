"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { StarRating } from "@/components/ui/star-rating";
import { Textarea } from "@/components/ui/textarea";
import { BookKindField } from "@/features/catalog/book-kind-field";
import { BoxChooser } from "@/features/catalog/box-chooser";
import { OwnedCopies } from "@/features/catalog/owned-copies";
import { OwnershipField } from "@/features/catalog/ownership-field";
import { PhotoFields } from "@/features/catalog/photo-fields";
import { hasSeriesFields, SeriesFields } from "@/features/catalog/series-fields";
import { TitleCoverFields } from "@/features/catalog/title-cover-fields";
import { WantedFormatField } from "@/features/catalog/wanted-format-field";
import { useEntryForm } from "@/features/catalog/use-entry-form";
import { LIST_NAMES } from "@/lib/added-notice";
import { getDisplayBox, getDisplayTitle, type CatalogEntry } from "@/types/media";

interface EntryEditFormProps {
  entry: CatalogEntry;
  onSaved: (entry: CatalogEntry) => void;
  onDeleted: () => void;
  onCancel: () => void;
  onUnsavedChange?: (unsaved: boolean) => void;
}

/** Edits the user's own side of an entry: which list it's on, rating, copies and notes. */
export function EntryEditForm({ entry, onSaved, onDeleted, onCancel, onUnsavedChange }: EntryEditFormProps) {
  const form = useEntryForm({ entry, onSaved, onDeleted, onUnsavedChange });
  const { fields, setField, pending, error } = form;
  const headingRef = useRef<HTMLHeadingElement>(null);

  const savedBox = getDisplayBox({ ...entry, coverUrlOverride: null });
  const coverBox = form.chosenBoxes.find(({ platform }) => platform === savedBox?.platform) ?? savedBox;

  let saveLabel = "Save changes";
  if (fields.ownership !== entry.ownership) saveLabel = `Move to ${LIST_NAMES[fields.ownership]}`;

  // The Edit button that opened the form is gone, and focus with it.
  useEffect(() => headingRef.current?.focus(), []);

  return (
    <div className="flex flex-col gap-5">
      <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold text-foreground focus:outline-none">
        Edit {getDisplayTitle(entry)}
      </h2>

      <OwnershipField
        value={fields.ownership}
        saved={entry.ownership}
        disabled={pending !== null}
        onChange={(ownership) => setField("ownership", ownership)}
      />

      <PhotoFields
        title={entry.mediaItem}
        box={coverBox}
        photos={form.photos}
        coverUrl={fields.coverUrlOverride}
        disabled={pending !== null}
        onCoverUrlChange={(coverUrl) => setField("coverUrlOverride", coverUrl)}
      >
        {entry.mediaItem.mediaType === "GAME" && entry.mediaItem.source !== "MANUAL" && (
          <BoxChooser
            entryId={entry.id}
            chosen={form.chosenBoxes}
            disabled={pending !== null}
            onChoose={form.chooseBox}
          />
        )}
      </PhotoFields>

      {fields.ownership === "WISHLIST" && (
        <WantedFormatField
          mediaType={entry.mediaItem.mediaType}
          value={fields.wantedFormat}
          onChange={(format) => setField("wantedFormat", format)}
        />
      )}

      {fields.ownership === "OWNED" && (
        <>
          <TitleCoverFields
            entry={entry}
            title={fields.titleOverride}
            coverUrl={fields.coverUrlOverride}
            onTitleChange={(title) => setField("titleOverride", title)}
            onCoverUrlChange={(coverUrl) => setField("coverUrlOverride", coverUrl)}
          />
          {hasSeriesFields(entry.mediaItem.mediaType) && (
            <SeriesFields
              entry={entry}
              series={fields.series}
              position={fields.seriesPosition}
              onSeriesChange={(series) => setField("series", series)}
              onPositionChange={(position) => setField("seriesPosition", position)}
            />
          )}
          {entry.mediaItem.mediaType === "BOOK" && (
            <BookKindField
              automatic={entry.mediaItem.bookKind ?? null}
              value={fields.bookKindOverride}
              disabled={pending !== null}
              onChange={(kind) => setField("bookKindOverride", kind)}
            />
          )}
          <div className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-surface-foreground">Your rating</span>
            <StarRating value={fields.rating} onChange={(rating) => setField("rating", rating)} />
          </div>
          <OwnedCopies
            mediaItem={entry.mediaItem}
            copies={form.copies}
            seasonsNeedReview={entry.seasonsNeedReview}
            onChange={form.setCopies}
          />
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-surface-foreground">Notes</span>
            <Textarea
              rows={3}
              value={fields.reviewNotes}
              onChange={(event) => setField("reviewNotes", event.target.value)}
            />
          </label>
        </>
      )}

      {error && <ErrorMessage message={error} />}

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <RemoveEntry list={LIST_NAMES[entry.ownership]} removing={pending === "delete"} onRemove={form.remove} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="ghost" onClick={onCancel} disabled={pending !== null}>
            Cancel
          </Button>
          <Button onClick={form.save} disabled={pending !== null}>
            {pending === "save" ? "Saving..." : saveLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

interface RemoveEntryProps {
  // "vault" or "wishlist".
  list: string;
  removing: boolean;
  onRemove: () => void;
}

function RemoveEntry({ list, removing, onRemove }: RemoveEntryProps) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button variant="danger" size="sm" onClick={() => setConfirming(true)} className="self-start sm:self-auto">
        Remove
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground">Remove from your {list}?</span>
      <Button variant="danger" size="sm" onClick={onRemove} disabled={removing}>
        {removing ? "Removing..." : "Confirm"}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={removing}>
        Keep it
      </Button>
    </div>
  );
}

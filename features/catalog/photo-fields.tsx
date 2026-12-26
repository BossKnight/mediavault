import { useState } from "react";
import dynamic from "next/dynamic";
import { X } from "@/components/ui/icons";
import { AddPhotoButtons } from "@/features/catalog/add-photo-buttons";
import type { PhotoEdits } from "@/features/catalog/use-photo-edits";
import { cn } from "@/lib/utils";
import { MAX_PHOTOS, type CatalogEntry } from "@/types/media";

const PhotoCropDialog = dynamic(
  () => import("@/features/catalog/photo-crop-dialog").then((mod) => mod.PhotoCropDialog),
  { ssr: false },
);

interface PhotoFieldsProps {
  title: Pick<CatalogEntry["mediaItem"], "mediaType" | "coverUrl">;
  photos: PhotoEdits;
  // Empty for the original cover.
  coverUrl: string;
  disabled: boolean;
  onCoverUrlChange: (coverUrl: string) => void;
}

/** Adds the user's own photos and picks which picture is the cover. */
export function PhotoFields({ title, photos: edits, coverUrl, disabled, onCoverUrlChange }: PhotoFieldsProps) {
  const [picked, setPicked] = useState<File | null>(null);
  const shape = title.mediaType === "GAME" ? 3 / 4 : 2 / 3;
  const full = edits.photos.length >= MAX_PHOTOS;
  const choices = [
    { url: "", label: "Original" },
    ...edits.photos.map((photo, index) => ({ url: photo.url, label: `Photo ${index + 1}`, photo })),
  ];

  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-3 text-sm">
      <legend className="mb-1.5 font-medium text-surface-foreground">Cover and photos</legend>
      {edits.photos.length > 0 && (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {choices.map(({ url, label, ...choice }) => (
            <CoverChoice
              key={url}
              label={label}
              pictureUrl={url || title.coverUrl}
              shape={shape}
              checked={coverUrl === url}
              onSelect={() => onCoverUrlChange(url)}
              onRemove={
                "photo" in choice
                  ? () => {
                      edits.remove(choice.photo);
                      if (coverUrl === url) onCoverUrlChange("");
                    }
                  : undefined
              }
            />
          ))}
        </div>
      )}
      <AddPhotoButtons disabled={disabled || full} onPicked={setPicked} />
      <p className="text-xs text-muted-foreground">
        {full ? `That's the most an item can hold, ${MAX_PHOTOS} photos.` : "Only you can see your photos."}
      </p>
      {picked && (
        <PhotoCropDialog
          file={picked}
          shape={shape}
          onCropped={(jpeg) => {
            onCoverUrlChange(edits.add(jpeg));
            setPicked(null);
          }}
          onClose={() => setPicked(null)}
        />
      )}
    </fieldset>
  );
}

interface CoverChoiceProps {
  label: string;
  // null when the title has no cover of its own.
  pictureUrl: string | null;
  // The frame's width over its height.
  shape: number;
  checked: boolean;
  onSelect: () => void;
  // Left out for the original cover, which can't be removed.
  onRemove?: () => void;
}

function CoverChoice({ label, pictureUrl, shape, checked, onSelect, onRemove }: CoverChoiceProps) {
  return (
    <div className="relative">
      <label className="flex cursor-pointer flex-col gap-1.5">
        <span
          style={{ aspectRatio: shape }}
          className={cn(
            "flex items-center justify-center overflow-hidden bg-surface-raised text-xs text-muted-foreground rounded-lg border-2 hover:border-muted-foreground has-[+span>input:focus-visible]:ring-2 has-[+span>input:focus-visible]:ring-accent",
            checked ? "border-accent hover:border-accent" : "border-border",
          )}
        >
          {pictureUrl ? (
            // CoverFrame would pull a second copy of next/image into the vault's first load.
            // eslint-disable-next-line @next/next/no-img-element -- a small preview, already at its address
            <img src={pictureUrl} alt="" className="h-full w-full object-contain" />
          ) : (
            <span aria-hidden="true">No cover</span>
          )}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-surface-foreground">
          <input
            type="radio"
            name="cover"
            checked={checked}
            onChange={onSelect}
            className="h-4 w-4 accent-accent"
          />
          {checked ? `${label} (cover)` : label}
        </span>
      </label>
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove ${label.toLowerCase()}`}
          onClick={onRemove}
          className="focus-ring absolute right-1 top-1 rounded-full bg-black/70 p-2 text-white hover:bg-black disabled:opacity-40"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

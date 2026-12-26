import { type ReactNode, useState } from "react";
import dynamic from "next/dynamic";
import { AddPhotoButtons } from "@/features/catalog/add-photo-buttons";
import { CoverChoice } from "@/features/catalog/cover-choice";
import type { EditedPhoto, PhotoEdits } from "@/features/catalog/use-photo-edits";
import { boxScanUrl } from "@/lib/covers";
import { MAX_PHOTOS, type CatalogEntry, type GameBox } from "@/types/media";

const PhotoCropDialog = dynamic(
  () => import("@/features/catalog/photo-crop-dialog").then((mod) => mod.PhotoCropDialog),
  { ssr: false },
);

interface PhotoFieldsProps {
  title: Pick<CatalogEntry["mediaItem"], "mediaType" | "coverUrl">;
  // A game's real box, which is then its original cover.
  box?: GameBox | null;
  photos: PhotoEdits;
  // Empty for the original cover.
  coverUrl: string;
  disabled: boolean;
  onCoverUrlChange: (coverUrl: string) => void;
  // More ways to change the cover, under the photos.
  children?: ReactNode;
}

interface Choice {
  // Empty for the title's usual cover.
  url: string;
  label: string;
  pictureUrl: string | null;
  // The picture's width over its height.
  shape: number;
  // Set for the user's own, which can be removed.
  photo?: EditedPhoto;
}

type Title = PhotoFieldsProps["title"];

/** The covers a title comes with. A game with a real box can still go back to the cover it had before. */
function providedCovers(title: Title, box: GameBox | null, shape: number): Choice[] {
  if (!box) return [{ url: "", label: "Original", pictureUrl: title.coverUrl, shape }];
  const catalogCover = { url: title.coverUrl ?? "", label: "Catalog cover", pictureUrl: title.coverUrl, shape };
  return [
    { url: "", label: "Box", pictureUrl: boxScanUrl(box.url), shape: box.shape ?? shape },
    ...(title.coverUrl ? [catalogCover] : []),
  ];
}

/** Adds the user's own photos and picks which picture is the cover. */
export function PhotoFields({
  title,
  box = null,
  photos: edits,
  coverUrl,
  disabled,
  onCoverUrlChange,
  children,
}: PhotoFieldsProps) {
  const [picked, setPicked] = useState<File | null>(null);
  const shape = title.mediaType === "GAME" ? 3 / 4 : 2 / 3;
  const full = edits.photos.length >= MAX_PHOTOS;
  const choices: Choice[] = [
    ...providedCovers(title, box, shape),
    ...edits.photos.map((photo, index) => ({
      url: photo.url,
      label: `Photo ${index + 1}`,
      pictureUrl: photo.url,
      shape,
      photo,
    })),
  ];

  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-3 text-sm">
      <legend className="mb-1.5 font-medium text-surface-foreground">Cover and photos</legend>
      {(edits.photos.length > 0 || box) && (
        <div className="grid grid-cols-3 items-end gap-3 sm:grid-cols-4">
          {choices.map(({ url, photo, ...choice }) => (
            <CoverChoice
              key={url}
              group="cover"
              {...choice}
              note={coverUrl === url ? "(cover)" : undefined}
              checked={coverUrl === url}
              onSelect={() => onCoverUrlChange(url)}
              onRemove={
                photo
                  ? () => {
                      edits.remove(photo);
                      if (coverUrl === url) onCoverUrlChange("");
                    }
                  : undefined
              }
            />
          ))}
        </div>
      )}
      {children}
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

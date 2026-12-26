import { useState } from "react";
import { CoverArt } from "@/features/catalog/cover-art";
import { coverShape } from "@/features/catalog/cover-shape";
import { EntryCoverImage } from "@/features/catalog/entry-cover-image";
import { isBoxCover } from "@/lib/covers";
import { cn } from "@/lib/utils";
import { getDisplayBox, getDisplayCoverUrl, getDisplayTitle, type CatalogEntry } from "@/types/media";

interface CoverFrameProps {
  entry: CatalogEntry;
  // How wide the frame is at each breakpoint, for picking a sharp enough image.
  sizes: string;
  // The frame's width over its height. Left out for the cover's own.
  shape?: number;
  className?: string;
  priority?: boolean;
  // What stands in for a missing cover. Frames too narrow for a title take "small".
  artSize?: "large" | "small";
}

/**
 * A cover in a frame of its own shape, or one shared with its neighbors. The
 * whole cover is fitted inside, so an unusual shape gets space around it
 * rather than being stretched or cut off. A box scan that fails to load gives
 * way to the title's other cover, and that to the title itself, which would
 * otherwise be missing from the thumbnails.
 */
export function CoverFrame({ entry, sizes, shape = coverShape(entry), className, priority, artSize = "large" }: CoverFrameProps) {
  const { mediaItem } = entry;
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const box = getDisplayBox(entry);
  const hasBox = box !== null && !failedUrls.includes(box.url);
  const pictured = hasBox ? entry : { ...entry, boxes: [] };
  const coverUrl = getDisplayCoverUrl(pictured);
  // A game without a box cover has RAWG's wide promo art, which would leave the frame mostly empty.
  const isPromoArt =
    !hasBox && mediaItem.source === "RAWG" && !isBoxCover(mediaItem.coverUrl) && !entry.coverUrlOverride;

  return (
    <div
      style={{ aspectRatio: shape }}
      className={cn("relative w-full overflow-hidden bg-surface-raised", className)}
    >
      {coverUrl && !failedUrls.includes(coverUrl) ? (
        <EntryCoverImage
          key={coverUrl}
          entry={pictured}
          sizes={sizes}
          priority={priority}
          onError={() => setFailedUrls((urls) => [...urls, coverUrl])}
          className={isPromoArt ? "object-cover" : "object-contain"}
        />
      ) : (
        <CoverArt
          id={mediaItem.id}
          title={getDisplayTitle(entry)}
          mediaType={mediaItem.mediaType}
          size={artSize}
          className="h-full w-full"
        />
      )}
    </div>
  );
}

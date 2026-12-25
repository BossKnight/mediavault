import { useState } from "react";
import { CoverArt } from "@/features/catalog/cover-art";
import { EntryCoverImage } from "@/features/catalog/entry-cover-image";
import { isBoxCover } from "@/lib/covers";
import { cn } from "@/lib/utils";
import { getDisplayCoverUrl, getDisplayTitle, type CatalogEntry, type MediaType } from "@/types/media";

/** The frame's shape, the same for every title of a type. */
export function coverAspect(mediaType: MediaType): string {
  return mediaType === "GAME" ? "aspect-[3/4]" : "aspect-[2/3]";
}

interface CoverFrameProps {
  entry: CatalogEntry;
  // How wide the frame is at each breakpoint, for picking a sharp enough image.
  sizes: string;
  className?: string;
  priority?: boolean;
}

/**
 * A cover in a frame that's the same shape for every title of its type. The
 * whole cover is fitted inside, so an unusual shape gets space around it
 * rather than being stretched or cut off. A cover that fails to load gives
 * way to the title, which would otherwise be missing from the thumbnails.
 */
export function CoverFrame({ entry, sizes, className, priority }: CoverFrameProps) {
  const { mediaItem } = entry;
  const coverUrl = getDisplayCoverUrl(entry);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  // A game without a box cover has RAWG's wide promo art, which would leave the frame mostly empty.
  const isPromoArt = mediaItem.source === "RAWG" && !isBoxCover(mediaItem.coverUrl) && !entry.coverUrlOverride;

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden bg-surface-raised",
        coverAspect(mediaItem.mediaType),
        className,
      )}
    >
      {coverUrl && coverUrl !== failedUrl ? (
        <EntryCoverImage
          entry={entry}
          sizes={sizes}
          priority={priority}
          onError={() => setFailedUrl(coverUrl)}
          className={isPromoArt ? "object-cover" : "object-contain"}
        />
      ) : (
        <CoverArt
          id={mediaItem.id}
          title={getDisplayTitle(entry)}
          mediaType={mediaItem.mediaType}
          size="large"
          className="h-full w-full"
        />
      )}
    </div>
  );
}

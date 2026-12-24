import { CoverArt } from "@/features/catalog/cover-art";
import { EntryCoverImage } from "@/features/catalog/entry-cover-image";
import { cn } from "@/lib/utils";
import { getDisplayCoverUrl, getDisplayTitle, type CatalogEntry } from "@/types/media";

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
 * rather than being stretched or cut off.
 */
export function CoverFrame({ entry, sizes, className, priority }: CoverFrameProps) {
  const { mediaItem } = entry;
  // RAWG sends wide promo art, not box covers, which would leave the frame mostly empty.
  const isPromoArt = mediaItem.source === "RAWG" && !entry.coverUrlOverride;

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden bg-surface-raised",
        mediaItem.mediaType === "GAME" ? "aspect-[3/4]" : "aspect-[2/3]",
        className,
      )}
    >
      {getDisplayCoverUrl(entry) ? (
        <EntryCoverImage
          entry={entry}
          sizes={sizes}
          priority={priority}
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

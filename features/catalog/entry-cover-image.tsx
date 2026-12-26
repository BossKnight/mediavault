"use client";

import { CoverImage } from "@/features/catalog/cover-image";
import { getDisplayCoverUrl, type CatalogEntry } from "@/types/media";
import { cn } from "@/lib/utils";

interface EntryCoverImageProps {
  entry: Pick<CatalogEntry, "coverUrlOverride" | "boxes" | "boxPlatform"> & {
    mediaItem: Pick<CatalogEntry["mediaItem"], "coverUrl">;
  };
  sizes: string;
  className?: string;
  priority?: boolean;
  onError?: () => void;
}

/**
 * Fills its (relatively positioned) parent with a catalog entry's cover, or
 * renders nothing if there isn't one. Chooses between next/image and a
 * plain <img> based on whether the URL is a user-supplied override: the
 * shared providers' hosts are allowlisted in next.config.mjs and safe to
 * run through Next's image optimizer, but a pasted-in override can point
 * anywhere, so it's rendered directly instead of asking the optimizer to
 * fetch an arbitrary URL server-side.
 */
export function EntryCoverImage({ entry, sizes, className, priority, onError }: EntryCoverImageProps) {
  const coverUrl = getDisplayCoverUrl(entry);
  if (!coverUrl) return null;

  if (entry.coverUrlOverride) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- arbitrary user URL, can't go through next/image's allowlist
      <img
        src={coverUrl}
        alt=""
        loading={priority ? "eager" : "lazy"}
        onError={onError}
        className={cn("absolute inset-0 h-full w-full object-cover", className)}
      />
    );
  }

  return (
    <CoverImage
      src={coverUrl}
      sizes={sizes}
      className={className}
      priority={priority}
      quality={90}
      onError={onError}
    />
  );
}

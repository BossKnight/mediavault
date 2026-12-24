"use client";

import Image from "next/image";
import { getDisplayCoverUrl, type CatalogEntry } from "@/types/media";
import { cn } from "@/lib/utils";

// Must be listed under `images.qualities` in next.config.mjs.
const COVER_QUALITY = 90;

interface EntryCoverImageProps {
  entry: Pick<CatalogEntry, "coverUrlOverride"> & {
    mediaItem: Pick<CatalogEntry["mediaItem"], "coverUrl">;
  };
  sizes: string;
  className?: string;
  priority?: boolean;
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
export function EntryCoverImage({ entry, sizes, className, priority }: EntryCoverImageProps) {
  const coverUrl = getDisplayCoverUrl(entry);
  if (!coverUrl) return null;

  if (entry.coverUrlOverride) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- arbitrary user URL, can't go through next/image's allowlist
      <img src={coverUrl} alt="" className={cn("absolute inset-0 h-full w-full object-cover", className)} />
    );
  }

  return <Image src={coverUrl} alt="" fill sizes={sizes} className={className} priority={priority} quality={COVER_QUALITY} />;
}

"use client";

import { StarRating } from "@/components/ui/star-rating";
import { StatusBadge } from "@/features/catalog/status-badge";
import { CoverArt } from "@/features/catalog/cover-art";
import { EntryCoverImage } from "@/features/catalog/entry-cover-image";
import { Badge } from "@/components/ui/badge";
import { getDisplayCoverUrl, getDisplayTitle, type CatalogEntry } from "@/types/media";

interface CatalogItemCardProps {
  entry: CatalogEntry;
  onSelect: (entry: CatalogEntry) => void;
  // Set for the first visible row of cards so Next eagerly fetches (and
  // hints as high fetch-priority) whichever of them is likely this page's
  // LCP element. Left false for the rest, which stay lazy as normal.
  priority?: boolean;
}

export function CatalogItemCard({ entry, onSelect, priority }: CatalogItemCardProps) {
  const { mediaItem } = entry;
  const title = getDisplayTitle(entry);
  const coverUrl = getDisplayCoverUrl(entry);

  return (
    <button
      type="button"
      onClick={() => onSelect(entry)}
      className="focus-ring group flex flex-col overflow-hidden rounded-card border border-border bg-surface text-left transition-colors hover:border-muted-foreground"
    >
      <div className="relative aspect-[2/3] w-full bg-surface-raised">
        {coverUrl ? (
          <EntryCoverImage
            entry={entry}
            sizes="(min-width: 1024px) 200px, (min-width: 640px) 33vw, 45vw"
            className="object-cover transition-transform group-hover:scale-[1.02]"
            priority={priority}
          />
        ) : (
          <CoverArt
            id={mediaItem.id}
            title={title}
            mediaType={mediaItem.mediaType}
            className="h-full w-full"
          />
        )}
        <div className="absolute right-2 top-2">
          {entry.ownership === "WISHLIST" ? (
            <Badge>Wishlist</Badge>
          ) : (
            <StatusBadge status={entry.status} mediaType={mediaItem.mediaType} />
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="line-clamp-2 text-sm font-medium text-surface-foreground">{title}</p>
        <p className="text-xs text-muted-foreground">
          {mediaItem.releaseDate?.slice(0, 4) ?? "Unknown year"}
        </p>
        {entry.ownership === "OWNED" && <StarRating value={entry.rating} readOnly className="mt-1" />}
      </div>
    </button>
  );
}

"use client";

import { StarRating } from "@/components/ui/star-rating";
import { CoverArt } from "@/features/catalog/cover-art";
import { EntryCoverImage } from "@/features/catalog/entry-cover-image";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getDisplayCoverUrl, getDisplayTitle, listsPlatforms, type CatalogEntry } from "@/types/media";

// Cards are narrow, so a long platform list is cut to this many chips plus a
// "+N" chip carrying the rest.
const MAX_VISIBLE_PLATFORMS = 3;

interface CatalogItemCardProps {
  entry: CatalogEntry;
  onSelect: (entry: CatalogEntry) => void;
  // Set for the first visible row of cards so Next eagerly fetches (and
  // hints as high fetch-priority) whichever of them is likely this page's
  // LCP element. Left false for the rest, which stay lazy as normal.
  priority?: boolean;
  // Just added: ringed while the page's "Added ..." notice shows.
  highlighted?: boolean;
  // Its details are in the pane beside the list.
  selected?: boolean;
}

export function CatalogItemCard({ entry, onSelect, priority, highlighted, selected }: CatalogItemCardProps) {
  const { mediaItem } = entry;
  const title = getDisplayTitle(entry);
  const coverUrl = getDisplayCoverUrl(entry);
  // Wishlist entries can keep platforms from when they were owned, but they
  // aren't copies on the shelf, so only owned entries show them.
  const platforms = entry.ownership === "OWNED" && listsPlatforms(entry.mediaItem.mediaType) ? entry.platforms : [];
  const visiblePlatforms = platforms.slice(0, MAX_VISIBLE_PLATFORMS);
  const hiddenPlatforms = platforms.slice(MAX_VISIBLE_PLATFORMS);

  return (
    <button
      type="button"
      onClick={() => onSelect(entry)}
      aria-current={selected || undefined}
      className={cn(
        "focus-ring group flex flex-col overflow-hidden rounded-card border border-border bg-surface text-left transition-colors hover:border-muted-foreground",
        selected && "border-accent bg-accent-muted",
        highlighted && "border-accent ring-2 ring-accent",
      )}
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
        {entry.ownership === "WISHLIST" && <Badge className="absolute right-2 top-2">Wishlist</Badge>}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="line-clamp-2 text-sm font-medium text-surface-foreground">{title}</p>
        <p className="text-xs text-muted-foreground">
          {mediaItem.releaseDate?.slice(0, 4) ?? "Unknown year"}
        </p>
        {platforms.length > 0 && (
          <span className="mt-1 flex flex-wrap gap-1">
            {visiblePlatforms.map((platform) => (
              <Badge key={platform} className="px-2 py-0 text-[11px]">
                {platform}
              </Badge>
            ))}
            {hiddenPlatforms.length > 0 && (
              <Badge className="px-2 py-0 text-[11px]" title={hiddenPlatforms.join(", ")}>
                +{hiddenPlatforms.length}
                <span className="sr-only"> more: {hiddenPlatforms.join(", ")}</span>
              </Badge>
            )}
          </span>
        )}
        {entry.ownership === "OWNED" && <StarRating value={entry.rating} readOnly className="mt-1" />}
      </div>
    </button>
  );
}

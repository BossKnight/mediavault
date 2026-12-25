import { getDisplayCoverUrl, getDisplayTitle, type CatalogEntry } from "@/types/media";
import { recommendNext } from "@/lib/catalog";
import { CoverArt } from "@/features/catalog/cover-art";
import { EntryCoverImage } from "@/features/catalog/entry-cover-image";
import { Sparkles } from "@/components/ui/icons";

interface TryNextProps {
  entries: CatalogEntry[];
  onSelect: (entry: CatalogEntry) => void;
}

/** Suggests owned, unrated titles in the user's best-rated genres, once there's enough rating data. */
export function TryNext({ entries, onSelect }: TryNextProps) {
  const recommended = recommendNext(entries);
  if (recommended.length === 0) return null;

  return (
    <div className="rounded-card border border-border bg-surface-raised px-4 py-3">
      <div className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <Sparkles className="h-3.5 w-3.5 text-accent" />
        Try next, based on your ratings
      </div>
      <ul className="flex gap-2">
        {recommended.map((entry) => {
          const title = getDisplayTitle(entry);
          const coverUrl = getDisplayCoverUrl(entry);
          return (
            <li key={entry.id}>
              <button
                type="button"
                onClick={() => onSelect(entry)}
                title={title}
                aria-label={title}
                className="focus-ring relative block h-16 w-11 overflow-hidden rounded transition-transform hover:scale-105"
              >
                {coverUrl ? (
                  <EntryCoverImage entry={entry} sizes="44px" className="object-cover" />
                ) : (
                  <CoverArt
                    id={entry.mediaItem.id}
                    title={title}
                    mediaType={entry.mediaItem.mediaType}
                    size="small"
                    className="h-full w-full"
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

import { Badge } from "@/components/ui/badge";
import { Check } from "@/components/ui/icons";
import { CoverImage } from "@/features/catalog/cover-image";
import { SavedTitleNote } from "@/features/catalog/saved-title-note";
import { resultKey, resultMeta } from "@/features/catalog/search-result";
import type { OwnershipStatus, UnifiedSearchResult } from "@/types/media";

interface SearchResultListProps {
  results: UnifiedSearchResult[];
  // Titles added since the dialog opened, by result key, and to which list.
  addedLists: ReadonlyMap<string, OwnershipStatus>;
  onSelect: (result: UnifiedSearchResult) => void;
}

/** Titles to pick from in the Add Item dialog, each with its cover. */
export function SearchResultList({ results, addedLists, onSelect }: SearchResultListProps) {
  return (
    <ul className="flex flex-col gap-1">
      {results.map((result) => {
        const list = addedLists.get(resultKey(result)) ?? (result.ownedEntryId ? "OWNED" : null);
        return (
          <li key={resultKey(result)}>
            <button
              type="button"
              onClick={() => onSelect(result)}
              className="focus-ring flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-surface-raised"
            >
              <div className="relative h-16 w-11 shrink-0 overflow-hidden rounded bg-surface-raised">
                {result.coverUrl && (
                  <CoverImage src={result.coverUrl} sizes="44px" className="object-cover" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-medium text-surface-foreground">{result.title}</p>
                <p className="line-clamp-2 text-xs text-muted-foreground">{resultMeta(result)}</p>
                {result.saved && !list && <SavedTitleNote saved={result.saved} />}
              </div>
              {list && (
                <Badge tone="success" className="shrink-0 gap-1">
                  <Check className="h-3 w-3" aria-hidden="true" />
                  {list === "OWNED" ? "In your vault" : "On your wishlist"}
                </Badge>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

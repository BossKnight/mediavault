import { Button } from "@/components/ui/button";
import { SearchResultList } from "@/features/catalog/search-result-list";
import type { OwnershipStatus, UnifiedSearchResult } from "@/types/media";

interface AddItemChooseStepProps {
  results: UnifiedSearchResult[];
  addedLists: ReadonlyMap<string, OwnershipStatus>;
  onSelect: (result: UnifiedSearchResult) => void;
  // Offered when the title on the box can be searched for.
  onSearchByTitle?: () => void;
  onBack: () => void;
}

/** The Add Item dialog's choose step: the titles a barcode could be. */
export function AddItemChooseStep({ results, addedLists, onSelect, onSearchByTitle, onBack }: AddItemChooseStepProps) {
  return (
    <div className="flex flex-col gap-4">
      {results.some(({ ownedEntryId }) => ownedEntryId) && (
        <p className="text-sm text-surface-foreground">
          You added this book by title. Pick the one marked “In your vault” to save the ISBN to it, or another to add
          it separately.
        </p>
      )}
      <div className="max-h-96 overflow-y-auto rounded-lg">
        <SearchResultList results={results} addedLists={addedLists} onSelect={onSelect} />
      </div>
      <div className="flex flex-col gap-2">
        {onSearchByTitle && (
          <Button variant="secondary" onClick={onSearchByTitle}>
            Search by title instead
          </Button>
        )}
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
      </div>
    </div>
  );
}

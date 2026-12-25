import { type FormEvent, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ErrorMessage } from "@/components/ui/error-message";
import { Input } from "@/components/ui/input";
import { SearchResultList } from "@/features/catalog/search-result-list";
import { searchTitles } from "@/features/import/import-requests";
import type { ImportItem } from "@/features/import/use-import";
import { MEDIA_TYPE_NOUNS, type OwnershipStatus, type UnifiedSearchResult } from "@/types/media";

const NONE_ADDED: ReadonlyMap<string, OwnershipStatus> = new Map();

interface ChooseTitleDialogProps {
  item: ImportItem;
  description: string;
  onClose: () => void;
  onChoose: (result: UnifiedSearchResult) => void;
}

/** Picks another title for an item, from what was found or a new search. */
export function ChooseTitleDialog({ item, description, onClose, onChoose }: ChooseTitleDialogProps) {
  const { row } = item;
  const [query, setQuery] = useState(row.title);
  const [results, setResults] = useState(item.results);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const queryId = useId();

  async function handleSearch(event: FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    setIsSearching(true);
    setError(null);
    try {
      setResults(await searchTitles(query.trim(), row.mediaType));
    } catch (searchError) {
      setError((searchError as Error).message);
    } finally {
      setIsSearching(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={`Which ${MEDIA_TYPE_NOUNS[row.mediaType].one} is it?`} description={description}>
        <form onSubmit={handleSearch} className="mb-4 flex gap-2">
          <label htmlFor={queryId} className="sr-only">
            Title
          </label>
          <Input id={queryId} value={query} onChange={(event) => setQuery(event.target.value)} className="flex-1" />
          <Button type="submit" variant="secondary" state={isSearching ? "loading" : "idle"} disabled={!query.trim()}>
            Search
          </Button>
        </form>
        {error && <ErrorMessage message={error} className="mb-4" />}
        {results.length > 0 ? (
          <SearchResultList results={results} addedLists={NONE_ADDED} onSelect={onChoose} />
        ) : (
          !error && !isSearching && (
            <p className="text-sm text-muted-foreground">Nothing found. Try fewer words or another spelling.</p>
          )
        )}
      </DialogContent>
    </Dialog>
  );
}

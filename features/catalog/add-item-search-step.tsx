"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Camera, Loader, Search } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { SearchResultList } from "@/features/catalog/search-result-list";
import type { useMediaSearch } from "@/features/catalog/use-media-search";
import { useIsDesktop } from "@/lib/use-media-query";
import {
  MEDIA_TYPES,
  MEDIA_TYPE_LABELS,
  MEDIA_TYPE_NOUNS,
  type MediaType,
  type OwnershipStatus,
  type UnifiedSearchResult,
} from "@/types/media";

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

interface AddItemSearchStepProps {
  mediaType: MediaType;
  onMediaTypeChange: (type: MediaType) => void;
  search: ReturnType<typeof useMediaSearch>;
  // Titles added since the dialog opened, by result key, and to which list.
  addedLists: ReadonlyMap<string, OwnershipStatus>;
  onScan: () => void;
  onSelect: (result: UnifiedSearchResult) => void;
  onAddByHand: () => void;
}

/** The Add Item dialog's search step: pick a type, type a title, choose a result. */
export function AddItemSearchStep({
  mediaType,
  onMediaTypeChange,
  search,
  addedLists,
  onScan,
  onSelect,
  onAddByHand,
}: AddItemSearchStepProps) {
  const { trimmedQuery, visibleResults, searching, searchError, noResults, checkingOtherTypes, foundIn } = search;
  const canScan = !useIsDesktop();
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Coming back to a kept query ("Back"), select it, so typing replaces it,
  // and picking from the same results is one click.
  useEffect(() => searchInputRef.current?.select(), []);

  return (
    <div className="flex flex-col gap-4">
      <div
        role="group"
        aria-label="Media type"
        className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-surface p-1"
      >
        {MEDIA_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            aria-pressed={mediaType === type}
            onClick={() => onMediaTypeChange(type)}
            className={`focus-ring rounded-md py-1.5 text-sm font-medium transition-colors ${
              mediaType === type
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:text-surface-foreground"
            }`}
          >
            {MEDIA_TYPE_LABELS[type]}
          </button>
        ))}
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={searchInputRef}
          autoFocus
          value={search.query}
          onChange={(event) => search.setQuery(event.target.value)}
          placeholder={`Search for a ${MEDIA_TYPE_NOUNS[mediaType].one}...`}
          className="pl-9"
          aria-label="Search"
        />
      </div>

      {canScan && (
        <Button type="button" variant="secondary" onClick={onScan} className="justify-center gap-2">
          <Camera className="h-4 w-4" />
          Scan barcode
        </Button>
      )}

      <div className="max-h-80 min-h-24 overflow-y-auto rounded-lg">
        {searching && (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader className="h-4 w-4" />
            Searching...
          </div>
        )}

        {!searching && trimmedQuery && searchError && (
          <ErrorMessage message={searchError} className="items-center py-8 text-center">
            <Button variant="secondary" size="sm" onClick={search.retry}>
              Try again
            </Button>
          </ErrorMessage>
        )}

        {noResults && (
          <div className="flex flex-col items-center gap-3 py-8 text-center text-sm text-muted-foreground">
            <p>
              No {MEDIA_TYPE_NOUNS[mediaType].many} match &ldquo;{trimmedQuery}&rdquo;.
            </p>
            {checkingOtherTypes ? (
              <p className="flex items-center gap-2 text-xs">
                <Loader className="h-3.5 w-3.5" aria-hidden="true" />
                Checking other types...
              </p>
            ) : foundIn.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span>Found in:</span>
                {foundIn.map(({ type, count }) => (
                  <Button
                    key={type}
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      onMediaTypeChange(type);
                      // The button goes away with the switch; keep focus
                      // in the dialog, ready to refine the search.
                      searchInputRef.current?.focus();
                    }}
                  >
                    {capitalize(MEDIA_TYPE_NOUNS[type].many)} ({count})
                  </Button>
                ))}
              </div>
            ) : (
              <p>Nothing in other types either. Check the spelling{canScan && ", or scan the barcode"}.</p>
            )}
          </div>
        )}

        {!searching && !trimmedQuery && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Start typing to search {MEDIA_TYPE_NOUNS[mediaType].many}.
            {mediaType === "COMIC" && " Add the issue number to go straight to it, like Saga 1."}
          </p>
        )}

        <SearchResultList results={visibleResults} addedLists={addedLists} onSelect={onSelect} />
      </div>

      {trimmedQuery && !searching && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-sm text-muted-foreground">
          <p>Not listed?</p>
          <Button variant="secondary" size="sm" onClick={onAddByHand}>
            Add it by hand
          </Button>
        </div>
      )}
    </div>
  );
}

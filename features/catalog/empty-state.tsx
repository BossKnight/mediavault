import { Button } from "@/components/ui/button";
import { LIST_NAMES } from "@/lib/added-notice";
import { MEDIA_TYPE_NOUNS, type MediaType, type OwnershipStatus } from "@/types/media";

interface EmptyStateProps {
  ownership: OwnershipStatus;
  mediaType: MediaType;
  // Whether the section holds titles that the filters are hiding.
  hasAnyEntries: boolean;
  onClearFilters: () => void;
}

/** Shown in place of a section's titles when there are none, or none match. */
export function EmptyState({ ownership, mediaType, hasAnyEntries, onClearFilters }: EmptyStateProps) {
  const noun = MEDIA_TYPE_NOUNS[mediaType];

  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-border px-4 py-16 text-center">
      <div className="flex flex-col items-center gap-1">
        <p className="text-sm font-medium text-foreground">
          {hasAnyEntries
            ? `No ${noun.many} match your filters`
            : `No ${noun.many} in your ${LIST_NAMES[ownership]} yet`}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasAnyEntries
            ? `Try another ${mediaType === "BOOK" ? "title or author" : "title"}, or clear the filters.`
            : `Use “Add item” to find a ${noun.one} you ${ownership === "OWNED" ? "own" : "want"}.`}
        </p>
      </div>
      {hasAnyEntries && (
        <Button variant="secondary" size="sm" onClick={onClearFilters}>
          Clear filters
        </Button>
      )}
    </div>
  );
}

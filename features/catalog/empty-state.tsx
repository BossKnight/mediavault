import { Button } from "@/components/ui/button";
import { OtherSectionMatches } from "@/features/catalog/other-section-matches";
import { LIST_NAMES } from "@/lib/added-notice";
import { MEDIA_TYPE_NOUNS, type MediaType, type OwnershipStatus } from "@/types/media";

interface EmptyStateProps {
  ownership: OwnershipStatus;
  mediaType: MediaType;
  // Whether the section holds titles that the search or filters are hiding.
  hasAnyEntries: boolean;
  search: string;
  // Whether any filter is chosen, besides the search.
  hasChoices: boolean;
  onClearFilters: () => void;
  onSectionChange: (section: MediaType) => void;
}

/** Names what found nothing. With both in use, either could be hiding a title, so neither is blamed alone. */
function describeNoMatch(titles: string, search: string, hasChoices: boolean): string {
  if (!search) return `No ${titles} match your filters`;
  return hasChoices ? `No ${titles} match “${search}” and your filters` : `No ${titles} match “${search}”`;
}

/** Shown in place of a section's titles when there are none, or none match. */
export function EmptyState({
  ownership,
  mediaType,
  hasAnyEntries,
  search,
  hasChoices,
  onClearFilters,
  onSectionChange,
}: EmptyStateProps) {
  const noun = MEDIA_TYPE_NOUNS[mediaType];
  const inUse = search && !hasChoices ? "search" : "filters";

  return (
    <div className="flex flex-col items-center gap-4 rounded-card border border-dashed border-border px-4 py-16 text-center">
      <div className="flex w-full flex-col items-center gap-1">
        {/* A long search with no spaces would otherwise run off a phone's screen. */}
        <p className="max-w-full text-sm font-medium text-foreground [overflow-wrap:anywhere]">
          {hasAnyEntries
            ? describeNoMatch(noun.many, search, hasChoices)
            : `No ${noun.many} in your ${LIST_NAMES[ownership]} yet`}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasAnyEntries
            ? `Try another ${mediaType === "BOOK" ? "title or author" : "title"}, or clear the ${inUse}.`
            : `Use “Add item” to find a ${noun.one} you ${ownership === "OWNED" ? "own" : "want"}.`}
        </p>
      </div>
      {hasAnyEntries && search && (
        <OtherSectionMatches
          // Starts over for each search, so the last one's counts never show under a new one.
          key={`${mediaType}-${search}`}
          ownership={ownership}
          mediaType={mediaType}
          search={search}
          onSectionChange={onSectionChange}
        />
      )}
      {hasAnyEntries && (
        <Button variant={search ? "ghost" : "secondary"} size="sm" onClick={onClearFilters}>
          Clear {inUse}
        </Button>
      )}
    </div>
  );
}

import { Button } from "@/components/ui/button";
import { useApiData } from "@/features/catalog/use-api-data";
import { MEDIA_TYPE_SECTION_LABELS, type MediaType, type OwnershipStatus, type SectionMatches } from "@/types/media";

interface OtherSectionMatchesProps {
  ownership: OwnershipStatus;
  // The section that found nothing.
  mediaType: MediaType;
  search: string;
  onSectionChange: (section: MediaType) => void;
}

/** Where else a search that found nothing here has matches, each a button that opens its section. */
export function OtherSectionMatches({ ownership, mediaType, search, onSectionChange }: OtherSectionMatchesProps) {
  const params = new URLSearchParams({ ownership, mediaType, q: search });
  const result = useApiData<{ matches: SectionMatches[] }>(`/api/catalog/matches?${params}`);
  const matches = result.status === "ready" ? result.data.matches : [];

  return (
    <div className="flex flex-col items-center gap-3">
      {/* On the page from the start, because screen readers only announce text that changes inside a status. */}
      <p role="status" className="text-sm text-muted-foreground">
        {result.status === "loading" && "Checking your other sections..."}
        {result.status === "error" && "Couldn’t check your other sections."}
        {result.status === "ready" &&
          (matches.length > 0 ? "Found in your other sections:" : "Nothing in your other sections either.")}
      </p>
      {result.status === "error" && (
        <Button variant="secondary" size="sm" onClick={result.reload}>
          Try again
        </Button>
      )}
      {matches.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2">
          {matches.map(({ mediaType: section, count }) => (
            <Button key={section} variant="secondary" size="sm" onClick={() => onSectionChange(section)}>
              {count} in {MEDIA_TYPE_SECTION_LABELS[section]}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

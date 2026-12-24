import { cn } from "@/lib/utils";
import { MEDIA_TYPES, MEDIA_TYPE_SECTION_LABELS, type CatalogStats, type MediaType } from "@/types/media";

interface MediaTypeTabsProps {
  value: MediaType;
  counts: CatalogStats["byMediaType"];
  onChange: (value: MediaType) => void;
}

/** Switches the vault or wishlist between its sections, one media type each. */
export function MediaTypeTabs({ value, counts, onChange }: MediaTypeTabsProps) {
  return (
    <div role="group" aria-label="Media type" className="flex flex-wrap gap-x-1 border-b border-border sm:gap-x-4">
      {MEDIA_TYPES.map((type) => (
        <button
          key={type}
          type="button"
          onClick={() => onChange(type)}
          aria-pressed={value === type}
          className={cn(
            "focus-ring -mb-px flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-t-md border-b-2 px-2 text-sm font-medium transition-colors",
            value === type
              ? "border-accent text-foreground"
              : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
          )}
        >
          {MEDIA_TYPE_SECTION_LABELS[type]}
          <span className="text-xs font-normal text-muted-foreground">{counts[type]}</span>
        </button>
      ))}
    </div>
  );
}

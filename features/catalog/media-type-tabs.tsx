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
    <div role="group" aria-label="Media type" className="grid grid-cols-3 border-b border-border sm:flex sm:flex-wrap sm:gap-x-4 xl:flex-col xl:gap-1 xl:border-b-0">
      {MEDIA_TYPES.map((type) => (
        <button
          key={type}
          type="button"
          onClick={() => onChange(type)}
          aria-pressed={value === type}
          className={cn(
            "focus-ring -mb-px flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-t-md border-b-2 px-1.5 text-sm font-medium transition-colors xl:mb-0 xl:justify-between xl:rounded-lg xl:border-b-0 xl:px-3",
            value === type
              ? "border-accent text-foreground xl:bg-accent-muted xl:text-accent-muted-foreground"
              : "border-transparent text-muted-foreground hover:border-border hover:text-foreground xl:hover:bg-surface-raised",
          )}
        >
          {MEDIA_TYPE_SECTION_LABELS[type]}
          <span className={cn("text-xs font-normal", value === type ? "text-muted-foreground xl:text-accent-muted-foreground" : "text-muted-foreground")}>{counts[type]}</span>
        </button>
      ))}
    </div>
  );
}

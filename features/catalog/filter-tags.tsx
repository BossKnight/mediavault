import { useRef } from "react";
import { X } from "@/components/ui/icons";
import { activeChoices, describeChoice } from "@/features/catalog/filter-labels";
import type { FilterChoices, FilterKey, MediaType } from "@/types/media";

interface FilterTagsProps {
  mediaType: MediaType;
  choices: FilterChoices;
  onRemove: (key: FilterKey) => void;
  onClear: () => void;
}

/** The filters in use above the titles, each with a button to remove it. */
export function FilterTags({ mediaType, choices, onRemove, onClear }: FilterTagsProps) {
  const groupRef = useRef<HTMLDivElement>(null);
  const active = activeChoices(choices);

  // The button pressed is about to go, so its focus moves to the group, which stays.
  function change(apply: () => void) {
    groupRef.current?.focus();
    apply();
  }

  return (
    <div
      ref={groupRef}
      role="group"
      aria-label="Filters in use"
      tabIndex={-1}
      className={active.length > 0 ? "flex flex-wrap items-center gap-2 outline-none" : "sr-only"}
    >
      {active.map(({ key, value }) => {
        const name = describeChoice(key, value, mediaType);
        return (
          <button
            key={key}
            type="button"
            aria-label={`Remove filter ${name}`}
            onClick={() => change(() => onRemove(key))}
            className="focus-ring flex min-h-10 max-w-full items-center gap-2 rounded-full border border-accent/40 bg-accent-muted py-1 pl-3 pr-2.5 text-left text-xs text-accent-muted-foreground transition-colors hover:border-accent sm:min-h-8"
          >
            <span className="min-w-0 break-words font-medium">{name}</span>
            <X className="h-3.5 w-3.5 shrink-0" />
          </button>
        );
      })}
      {active.length > 1 && (
        <button
          type="button"
          onClick={() => change(onClear)}
          className="focus-ring min-h-10 rounded-full px-2 text-xs font-medium text-accent hover:text-accent-hover sm:min-h-8"
        >
          Clear all
        </button>
      )}
    </div>
  );
}

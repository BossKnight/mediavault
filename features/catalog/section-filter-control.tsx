import { useId, useRef, useState } from "react";
import { ChevronDown } from "@/components/ui/icons";
import { activeChoices, filterLabel } from "@/features/catalog/filter-labels";
import { FilterList } from "@/features/catalog/filter-list";
import { LazyFilterDialog, preloadFilterDialog } from "@/features/catalog/lazy-modals";
import type { FilterChoices, FilterKey, MediaType, SectionFilter } from "@/types/media";

interface SectionFilterControlProps {
  mediaType: MediaType;
  // Every filter the section offers, counted over all its titles.
  filters: SectionFilter[];
  // The same, counted over what the choices made leave.
  narrowedFilters?: SectionFilter[];
  choices: FilterChoices;
  onChange: (key: FilterKey, value: string | null) => void;
}

/**
 * Narrows a section: a list whose heading is a menu of the section's filters,
 * in the filters pane, or behind a button on smaller screens.
 */
export function SectionFilterControl({ mediaType, filters, narrowedFilters, choices, onChange }: SectionFilterControlProps) {
  const active = activeChoices(choices);
  const [shownKey, setShownKey] = useState<FilterKey | undefined>(active[0]?.key);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const total = filters.find(({ key }) => key === shownKey) ?? filters[0];
  const filter = (active.length > 0 && narrowedFilters?.find(({ key }) => key === total?.key)) || total;
  if (!filter) return null;

  const renderList = (rowsClassName: string, afterChoice?: () => void) => (
    <div className="flex flex-col gap-2">
      <FilterMenu mediaType={mediaType} filters={filters} value={filter.key} onChange={setShownKey} />
      <FilterList
        key={filter.key}
        mediaType={mediaType}
        filter={filter}
        value={choices[filter.key] ?? null}
        onChange={(value) => {
          onChange(filter.key, value);
          afterChoice?.();
        }}
        rowsClassName={rowsClassName}
      />
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerEnter={preloadFilterDialog}
        onFocus={preloadFilterDialog}
        onClick={() => setOpen(true)}
        className="focus-ring flex h-10 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-surface-foreground transition-colors hover:bg-surface-raised sm:h-9 xl:hidden"
      >
        Filters{" "}
        {active.length > 0 && (
          <span className="rounded-full bg-accent px-1.5 text-accent-foreground">
            {active.length} <span className="sr-only">in use</span>
          </span>
        )}
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
      {open && (
        <LazyFilterDialog title="Filters" onClose={() => setOpen(false)} returnFocusTo={triggerRef}>
          {renderList("max-h-[55dvh]", () => setOpen(false))}
        </LazyFilterDialog>
      )}
      <div className="hidden xl:block">{renderList("max-h-[max(16rem,calc(100vh-34rem))]")}</div>
    </>
  );
}

interface FilterMenuProps {
  mediaType: MediaType;
  filters: SectionFilter[];
  value: FilterKey;
  onChange: (key: FilterKey) => void;
}

/** The list's heading, which picks the filter it shows. */
function FilterMenu({ mediaType, filters, value, onChange }: FilterMenuProps) {
  const labelId = useId();
  return (
    <div className="relative">
      <span id={labelId} className="sr-only">
        Filter by
      </span>
      <select
        aria-labelledby={labelId}
        value={value}
        onChange={(event) => onChange(event.target.value as FilterKey)}
        className="focus-ring h-10 w-full appearance-none rounded-lg border border-border bg-surface py-0 pl-3 pr-8 text-sm font-semibold text-surface-foreground transition-colors hover:bg-surface-raised xl:h-9"
      >
        {filters.map(({ key }) => (
          <option key={key} value={key}>
            {filterLabel(key, mediaType)}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

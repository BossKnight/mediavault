import { useRef, useState } from "react";
import { ChevronDown } from "@/components/ui/icons";
import { FilterList, filterLabel, type FilterListProps } from "@/features/catalog/filter-list";
import { LazyFilterDialog, preloadFilterDialog } from "@/features/catalog/lazy-modals";
import { platformName } from "@/types/media";

/** Narrows a section by one filter: a list in the filters pane, or a button that opens the same list on smaller screens. */
export function SectionFilterControl(props: Omit<FilterListProps, "rowsClassName">) {
  const { mediaType, filter, value } = props;
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const label = filterLabel(filter.key, mediaType);
  const chosen = filter.options.find((option) => option.value.toLowerCase() === value?.toLowerCase());

  function choose(next: string | null) {
    props.onChange(next);
    setOpen(false);
  }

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
        className="focus-ring flex h-10 min-w-0 max-w-full items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-raised sm:h-7 xl:hidden"
      >
        {label}{" "}
        <span className="truncate text-foreground">{chosen?.label ?? (value ? platformName(value) : "All")}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0" />
      </button>
      {open && (
        <LazyFilterDialog title={label} onClose={() => setOpen(false)} returnFocusTo={triggerRef}>
          <FilterList {...props} onChange={choose} rowsClassName="max-h-[60dvh]" />
        </LazyFilterDialog>
      )}
      <div className="hidden flex-col gap-2 xl:flex">
        <p aria-hidden="true" className="text-xs font-medium text-muted-foreground">
          {label}
        </p>
        <FilterList {...props} rowsClassName="max-h-[max(16rem,calc(100vh-34rem))]" />
      </div>
    </>
  );
}

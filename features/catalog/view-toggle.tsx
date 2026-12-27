"use client";

import { Cards, Grid, List } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import type { CatalogLayout } from "@/types/media";

const OPTIONS: { value: CatalogLayout; label: string; Icon: typeof Grid }[] = [
  { value: "grid", label: "Thumbnails", Icon: Grid },
  { value: "cards", label: "Cards", Icon: Cards },
  { value: "list", label: "List", Icon: List },
];

interface ViewToggleProps {
  value: CatalogLayout;
  onChange: (value: CatalogLayout) => void;
  // Only some sections have them.
  offersCards: boolean;
}

/** Switches the vault between its layouts. */
export function ViewToggle({ value, onChange, offersCards }: ViewToggleProps) {
  return (
    <div role="group" aria-label="Display" className="col-start-2 row-start-2 flex rounded-lg sm:gap-1 border border-border bg-surface p-[3px] sm:p-1">
      {OPTIONS.filter((option) => offersCards || option.value !== "cards").map(({ value: option, label, Icon }) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(option)}
          aria-pressed={value === option}
          className={cn(
            "focus-ring flex min-h-8 items-center gap-1.5 rounded-md px-2 text-sm font-medium sm:px-2.5 transition-colors",
            value === option
              ? "bg-accent text-accent-foreground"
              : "text-muted-foreground hover:text-surface-foreground",
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
          <span className="max-sm:sr-only">{label}</span>
        </button>
      ))}
    </div>
  );
}

import { useState } from "react";
import { ChevronDown } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import type { FilterOption } from "@/types/media";

interface FilterRowProps {
  name: string;
  count: number;
  // What the count is of, when it isn't titles.
  unit: string | null;
  selected: boolean;
  onClick: () => void;
  className?: string;
}

/** One option in a filter's list, with how many it holds. */
export function FilterRow({ name, count, unit, selected, onClick, className }: FilterRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        // The ring goes inside, where the scrolling rows can't cut it off.
        "flex min-h-11 w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset xl:min-h-9",
        selected
          ? "bg-accent font-medium text-accent-foreground hover:bg-accent-hover focus-visible:ring-accent-foreground"
          : "text-surface-foreground hover:bg-surface-raised focus-visible:ring-accent",
        className,
      )}
    >
      <span className="min-w-0 break-words">{name}</span>{" "}
      <span
        className={cn(
          "min-w-8 shrink-0 rounded px-1.5 py-0.5 text-center text-xs font-medium tabular-nums",
          selected ? "bg-accent-foreground text-accent" : "bg-muted text-muted-foreground",
        )}
      >
        {count}
        {unit && <span className="sr-only">{` ${unit}`}</span>}
      </span>
    </button>
  );
}

interface DecadeRowsProps {
  decade: FilterOption;
  years: FilterOption[];
  unit: string | null;
  value: string | null;
  onChange: (value: string) => void;
}

/** A decade to choose, with a button that opens its single years. */
export function DecadeRows({ decade, years, unit, value, onChange }: DecadeRowsProps) {
  const [open, setOpen] = useState(() => years.some((year) => year.value === value));
  return (
    <div>
      <div className="flex items-stretch">
        <button
          type="button"
          aria-expanded={open}
          aria-label={`Years in the ${decade.label}`}
          onClick={() => setOpen(!open)}
          className="flex w-11 shrink-0 items-center justify-center text-muted-foreground outline-none transition-colors hover:bg-surface-raised hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent xl:w-8"
        >
          <ChevronDown className={cn("h-4 w-4 transition-transform", !open && "-rotate-90")} />
        </button>
        <FilterRow
          name={decade.label}
          count={decade.count}
          unit={unit}
          selected={decade.value === value}
          onClick={() => onChange(decade.value)}
          className="min-w-0 flex-1 pl-2"
        />
      </div>
      {open &&
        years.map((year) => (
          <FilterRow
            key={year.value}
            name={year.label}
            count={year.count}
            unit={unit}
            selected={year.value === value}
            onClick={() => onChange(year.value)}
            className="pl-14 xl:pl-10"
          />
        ))}
    </div>
  );
}

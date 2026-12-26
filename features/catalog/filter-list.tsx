import { useEffect, useRef, useState, type ComponentType, type SVGProps } from "react";
import { Search, SortAlphabetical, SortByCount } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { choiceLabel, filterLabel } from "@/features/catalog/filter-labels";
import { DecadeRows, FilterRow } from "@/features/catalog/filter-row";
import { cn } from "@/lib/utils";
import {
  MEDIA_TYPE_NOUNS,
  type FilterKey,
  type FilterOption,
  type MediaType,
  type SectionFilter,
} from "@/types/media";

type ListOrder = "name" | "count";

/** Disc formats, fiction or non-fiction, and decades are a few rows, quicker to read than to search. */
const isShortList = (key: FilterKey, mediaType: MediaType) =>
  key === "date" || (key === "format" && mediaType !== "GAME");

export interface FilterListProps {
  mediaType: MediaType;
  filter: SectionFilter;
  // null for all of them.
  value: string | null;
  onChange: (value: string | null) => void;
  // How tall the rows may grow before they scroll.
  rowsClassName?: string;
}

function visibleOptions({ key, options }: SectionFilter, value: string | null, search: string, order: ListOrder) {
  // The last title there may have just been edited away.
  const isMissing = value !== null && !options.flatMap((option) => [option, ...(option.years ?? [])]).some((option) => option.value.toLowerCase() === value.toLowerCase());
  const all: FilterOption[] = isMissing ? [...options, { value, label: choiceLabel(key, value), count: 0 }] : options;
  const query = search.trim().toLowerCase();
  // The stored name matches too, so "PS4" finds PlayStation 4.
  const shown = all.filter((option) => [option.label, option.value].some((name) => name.toLowerCase().includes(query)));
  return order === "count" ? shown.toSorted((a, b) => b.count - a.count) : shown;
}

/** One filter's options with their counts, to search, put in order and choose from. */
export function FilterList({ mediaType, filter, value, onChange, rowsClassName }: FilterListProps) {
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState<ListOrder>("name");
  const label = filterLabel(filter.key, mediaType);
  const shown = visibleOptions(filter, value, search, order);
  const rowsRef = useRef<HTMLDivElement>(null);
  const unit = filter.countsVolumes ? "volumes" : null;

  // A choice made earlier can be far down the list.
  useEffect(() => {
    const rows = rowsRef.current;
    const chosen = rows?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (rows && chosen) rows.scrollTop = chosen.offsetTop - rows.clientHeight / 2;
  }, []);

  return (
    <div className="flex flex-col gap-2">
      {!isShortList(filter.key, mediaType) && (
        <div className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search..."
              aria-label={`Search ${label.toLowerCase()}`}
              className="h-10 pl-8 xl:h-8 xl:text-xs"
            />
          </div>
          <div role="group" aria-label={`${label} order`} className="flex shrink-0 rounded-lg border border-border">
            <OrderButton label="Sort A to Z" icon={SortAlphabetical} pressed={order === "name"} onClick={() => setOrder("name")} />
            <OrderButton label="Sort by count" icon={SortByCount} pressed={order === "count"} onClick={() => setOrder("count")} />
          </div>
        </div>
      )}
      <div
        ref={rowsRef}
        role="group"
        aria-label={label}
        className={cn("relative divide-y divide-border/40 overflow-y-auto rounded-lg border border-border bg-surface", rowsClassName)}
      >
        <FilterRow
          name={`All ${MEDIA_TYPE_NOUNS[mediaType].many}`}
          count={filter.total}
          unit={unit}
          selected={value === null}
          onClick={() => onChange(null)}
        />
        {shown.map((option) =>
          option.years ? (
            <DecadeRows key={option.value} decade={option} years={option.years} unit={unit} value={value} onChange={onChange} />
          ) : (
            <FilterRow
              key={option.value}
              name={option.label}
              count={option.count}
              unit={unit}
              selected={option.value.toLowerCase() === value?.toLowerCase()}
              onClick={() => onChange(option.value)}
            />
          ),
        )}
        {shown.length === 0 && <p className="px-3 py-2 text-xs text-muted-foreground">No match</p>}
      </div>
    </div>
  );
}

interface OrderButtonProps {
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  pressed: boolean;
  onClick: () => void;
}

function OrderButton({ label, icon: Icon, pressed, onClick }: OrderButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "focus-ring flex h-10 w-10 items-center justify-center transition-colors first:rounded-l-[0.45rem] last:rounded-r-[0.45rem] xl:h-8 xl:w-7",
        pressed ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-surface-raised hover:text-foreground",
      )}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

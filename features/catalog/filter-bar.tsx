"use client";

import { useRef, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { ChevronDown, Search, X } from "@/components/ui/icons";
import { CATALOG_SORT_LABELS, type CatalogSort } from "@/types/media";

interface FilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  // Books are searched by author too.
  searchesAuthors: boolean;
  sort: CatalogSort;
  onSortChange: (value: CatalogSort) => void;
  // The sorts this section offers. A table's headings can sort by others.
  sortOptions: CatalogSort[];
  // More filters, after the sort.
  children?: ReactNode;
}

/** Search and sort for the section on screen. */
export function FilterBar({
  search,
  onSearchChange,
  searchesAuthors,
  sort,
  onSortChange,
  sortOptions,
  children,
}: FilterBarProps) {
  return (
    // On phones, search shares its row with the view switch and Add item.
    <div className="contents flex-col gap-3 sm:flex">
      <SearchField value={search} onChange={onSearchChange} searchesAuthors={searchesAuthors} />

      <div className="col-span-3 row-start-3 flex flex-wrap items-center gap-2 xl:flex-col xl:items-stretch xl:gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <span id="catalog-sort-label">Sort</span>
          {/* A native select instead of Radix here: this is the one Select
              usage that renders eagerly on every catalog/wishlist visit
              rather than inside an on-demand modal, so it's worth the
              small amount of native-picker styling it gives up. */}
          <div className="relative xl:flex-1">
            <select
              aria-labelledby="catalog-sort-label"
              value={sort}
              onChange={(event) => onSortChange(event.target.value as CatalogSort)}
              className="focus-ring h-10 w-full appearance-none rounded-lg border border-border bg-surface py-0 pl-3 pr-8 text-sm font-medium text-surface-foreground transition-colors hover:bg-surface-raised sm:h-9"
            >
              {[...new Set([...sortOptions, sort])].map((option) => (
                <option key={option} value={option}>
                  {CATALOG_SORT_LABELS[option]}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  searchesAuthors: boolean;
}

function SearchField({ value, onChange, searchesAuthors }: SearchFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  function clear() {
    onChange("");
    // The button disappears once the field is empty, which would leave keyboard users with nothing focused.
    inputRef.current?.focus();
  }

  return (
    <div className="relative col-start-1 row-start-2 sm:max-w-sm">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      {/* Not type="search", because some browsers would draw a second X of their own. The right padding is always
          there, so text doesn't shift when the button appears. */}
      <Input
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={searchesAuthors ? "Title or author..." : "Filter by title..."}
        className="pl-9 pr-10"
        aria-label={searchesAuthors ? "Filter by title or author" : "Filter by title"}
      />
      {/* As tall as the field, so it's easy to tap. Its focus ring stays inside so it doesn't cover the field's edge. */}
      {value !== "" && (
        <button
          type="button"
          aria-label="Clear search"
          title="Clear search"
          onClick={clear}
          className="focus-ring absolute right-0 top-0 flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-surface-foreground focus-visible:ring-inset focus-visible:ring-offset-0"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      )}
    </div>
  );
}

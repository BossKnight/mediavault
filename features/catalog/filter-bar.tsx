"use client";

import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { ChevronDown, Search } from "@/components/ui/icons";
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
    <div className="flex flex-col gap-3">
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={searchesAuthors ? "Title or author..." : "Filter by title..."}
          className="pl-9"
          aria-label={searchesAuthors ? "Filter by title or author" : "Filter by title"}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 xl:flex-col xl:items-stretch xl:gap-5">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <span id="catalog-sort-label">Sort</span>
          {/* A native select instead of Radix here: this is the one Select
              usage that renders eagerly on every catalog/wishlist visit
              rather than inside an on-demand modal, so it's worth the
              small amount of native-picker styling it gives up. */}
          <div className="relative">
            <select
              aria-labelledby="catalog-sort-label"
              value={sort}
              onChange={(event) => onSortChange(event.target.value as CatalogSort)}
              className="focus-ring h-10 appearance-none sm:h-7 rounded-full border border-border bg-transparent py-0 pl-2.5 pr-6 text-xs font-medium text-foreground"
            >
              {[...new Set([...sortOptions, sort])].map((option) => (
                <option key={option} value={option}>
                  {CATALOG_SORT_LABELS[option]}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

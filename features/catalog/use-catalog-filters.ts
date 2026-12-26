import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  DEFAULT_SECTION,
  defaultSort,
  readDescendingParam,
  readFilterChoices,
  readSectionParam,
  readSectionSort,
} from "@/lib/catalog-params";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { FILTER_KEYS, type CatalogSort, type FilterChoices, type FilterKey, type MediaType, type OwnershipStatus } from "@/types/media";

export interface CatalogFilters {
  q: string;
  // The section on screen: movies, TV shows, games, books and comics are kept apart.
  mediaType: MediaType;
  choices: FilterChoices;
  sort: CatalogSort;
  // Z to A.
  descending: boolean;
}

/**
 * A list's section, search, filters and sort, kept in the URL. `applied` holds the
 * debounced search, so neither the URL nor the server fetch churns on every
 * keystroke.
 */
export function useCatalogFilters(ownership: OwnershipStatus) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentQuery = searchParams.toString();

  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const [mediaType, setMediaTypeState] = useState(() => readSectionParam(searchParams.get("type")));
  const [choices, setChoices] = useState(() =>
    readFilterChoices((key) => searchParams.get(key), mediaType),
  );
  const [sort, setSortState] = useState<CatalogSort>(() =>
    readSectionSort(searchParams.get("sort"), ownership, mediaType),
  );
  const [descending, setDescending] = useState(() => readDescendingParam(searchParams.get("dir"), sort));
  const q = useDebouncedValue(search, 300).trim();

  useEffect(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (mediaType !== DEFAULT_SECTION) params.set("type", mediaType);
    for (const key of FILTER_KEYS) {
      const choice = choices[key];
      if (choice) params.set(key, choice);
    }
    if (sort !== defaultSort(mediaType)) params.set("sort", sort);
    if (descending) params.set("dir", "desc");

    const query = params.toString();
    // Even an unchanged replace makes the server render the page again.
    if (query === currentQuery) return;
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [q, mediaType, choices, sort, descending, currentQuery, pathname, router]);

  function setMediaType(next: MediaType) {
    if (next === mediaType) return;
    setMediaTypeState(next);
    setChoices({});
    // A sort the user didn't pick shouldn't follow them out of its section.
    setSort(readSectionSort(sort === defaultSort(mediaType) ? null : sort, ownership, next));
  }

  function setSort(next: CatalogSort) {
    setSortState(next);
    setDescending(false);
  }

  /** Sorts by a table's column, or turns the order around when it's sorted by that already. */
  function sortByColumn(column: CatalogSort) {
    if (column === sort) setDescending(!descending);
    else setSort(column);
  }

  const clearChoices = () => setChoices({});

  function clearFilters() {
    setSearch("");
    clearChoices();
  }

  /** Narrows one filter to an option, or null for all of them, keeping the others. */
  function setChoice(key: FilterKey, value: string | null) {
    setChoices((current) => ({ ...current, [key]: value ?? undefined }));
  }

  const applied: CatalogFilters = { q, mediaType, choices, sort, descending };
  return { search, setSearch, setMediaType, setChoice, setSort, sortByColumn, clearChoices, clearFilters, applied };
}

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DEFAULT_SECTION, readSectionParam, readSortParam } from "@/lib/catalog-params";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import type { CatalogSort, MediaType } from "@/types/media";

export interface CatalogFilters {
  q: string;
  // The section on screen: movies, TV shows, games and books are kept apart.
  mediaType: MediaType;
  sort: CatalogSort;
}

/**
 * A list's section, search and sort, kept in the URL. `applied` holds the
 * debounced search, so neither the URL nor the server fetch churns on every
 * keystroke.
 */
export function useCatalogFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentQuery = searchParams.toString();

  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const [mediaType, setMediaType] = useState(() => readSectionParam(searchParams.get("type")));
  const [sort, setSort] = useState<CatalogSort>(() => readSortParam(searchParams.get("sort")));
  const q = useDebouncedValue(search, 300).trim();

  useEffect(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (mediaType !== DEFAULT_SECTION) params.set("type", mediaType);
    if (sort !== "recent") params.set("sort", sort);

    const query = params.toString();
    // Even an unchanged replace makes the server render the page again.
    if (query === currentQuery) return;
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [q, mediaType, sort, currentQuery, pathname, router]);

  const applied: CatalogFilters = { q, mediaType, sort };
  return { search, setSearch, setMediaType, setSort, clearSearch: () => setSearch(""), applied };
}

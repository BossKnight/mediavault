import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { readMediaTypeParam, readSortParam, readStatusParam } from "@/lib/catalog-params";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import type { CatalogSort, MediaType, WatchStatus } from "@/types/media";

export interface CatalogFilters {
  q: string;
  mediaType: "ALL" | MediaType;
  status: "ALL" | WatchStatus;
  sort: CatalogSort;
}

/**
 * A list's search, filters and sort, kept in the URL. `applied` holds the
 * debounced search, so neither the URL nor the server fetch churns on every
 * keystroke. The wishlist has no status filter, so it ignores that param.
 */
export function useCatalogFilters({ withStatus }: { withStatus: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentQuery = searchParams.toString();

  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const [mediaType, setMediaType] = useState<CatalogFilters["mediaType"]>(
    () => readMediaTypeParam(searchParams.get("type")) ?? "ALL",
  );
  const [status, setStatus] = useState<CatalogFilters["status"]>(
    () => (withStatus && readStatusParam(searchParams.get("status"))) || "ALL",
  );
  const [sort, setSort] = useState<CatalogSort>(() => readSortParam(searchParams.get("sort")));
  const q = useDebouncedValue(search, 300).trim();

  useEffect(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (mediaType !== "ALL") params.set("type", mediaType);
    if (status !== "ALL") params.set("status", status);
    if (sort !== "recent") params.set("sort", sort);

    const query = params.toString();
    // Even an unchanged replace makes the server render the page again.
    if (query === currentQuery) return;
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [q, mediaType, status, sort, currentQuery, pathname, router]);

  function clearFilters() {
    setSearch("");
    setMediaType("ALL");
    setStatus("ALL");
  }

  const applied: CatalogFilters = { q, mediaType, status, sort };
  return { search, setSearch, setMediaType, setStatus, setSort, clearFilters, applied };
}

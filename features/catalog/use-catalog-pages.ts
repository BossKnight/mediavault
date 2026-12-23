import { useEffect, useRef, useState } from "react";
import { LIST_NAMES } from "@/lib/added-notice";
import type { CatalogFilters } from "@/features/catalog/use-catalog-filters";
import type { CatalogEntry, OwnershipStatus } from "@/types/media";

interface CatalogPageResponse {
  entries: CatalogEntry[];
  nextCursor: string | null;
}

async function fetchPage(
  ownership: OwnershipStatus,
  { q, mediaType, status, sort }: CatalogFilters,
  cursor: string | null,
  signal: AbortSignal,
): Promise<CatalogPageResponse> {
  const params = new URLSearchParams({ ownership, sort });
  if (q) params.set("q", q);
  if (mediaType !== "ALL") params.set("mediaType", mediaType);
  if (status !== "ALL") params.set("status", status);
  if (cursor) params.set("cursor", cursor);

  const response = await fetch(`/api/catalog?${params}`, { signal });
  if (!response.ok) throw new Error(`Failed to load ${LIST_NAMES[ownership]}`);
  return (await response.json()) as CatalogPageResponse;
}

interface CatalogPagesOptions {
  ownership: OwnershipStatus;
  filters: CatalogFilters;
  initialEntries: CatalogEntry[];
  initialNextCursor: string | null;
}

/**
 * The loaded pages of one list. Filtering and sorting run on the server (see
 * lib/catalog-query.ts), so every filter change fetches page one again.
 */
export function useCatalogPages({
  ownership,
  filters,
  initialEntries,
  initialNextCursor,
}: CatalogPagesOptions) {
  const [entries, setEntries] = useState(initialEntries);
  const [nextCursor, setNextCursor] = useState(initialNextCursor);
  const [loadingPage, setLoadingPage] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const latestRequest = useRef<AbortController | null>(null);
  const isFirstRun = useRef(true);

  // One request at a time: a slow response for older filters must not land
  // in the list that replaced it.
  function startRequest(): AbortSignal {
    latestRequest.current?.abort();
    latestRequest.current = new AbortController();
    return latestRequest.current.signal;
  }

  async function reload() {
    const signal = startRequest();
    setLoadingPage(true);
    setLoadingMore(false);
    setLoadError(null);
    setLoadMoreError(null);
    try {
      const page = await fetchPage(ownership, filters, null, signal);
      if (signal.aborted) return;
      setEntries(page.entries);
      setNextCursor(page.nextCursor);
    } catch {
      if (!signal.aborted) setLoadError(`Couldn't load your ${LIST_NAMES[ownership]}. Try again.`);
    } finally {
      if (!signal.aborted) setLoadingPage(false);
    }
  }

  // While page one is loading or failed, the cursor belongs to the old filters.
  const canLoadMore = !loadingMore && !loadingPage && !loadError;

  async function loadMore() {
    if (!nextCursor || !canLoadMore) return;
    const signal = startRequest();
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const page = await fetchPage(ownership, filters, nextCursor, signal);
      if (signal.aborted) return;
      setEntries((current) => [...current, ...page.entries]);
      setNextCursor(page.nextCursor);
    } catch {
      if (!signal.aborted) setLoadMoreError("Couldn't load more items.");
    } finally {
      if (!signal.aborted) setLoadingMore(false);
    }
  }

  useEffect(() => {
    // The server already rendered the first page for the URL's filters.
    if (isFirstRun.current) {
      isFirstRun.current = false;
      return;
    }
    void reload();
    // Only a filter change reloads; `reload` itself is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.q, filters.mediaType, filters.status, filters.sort]);

  useEffect(() => () => latestRequest.current?.abort(), []);

  return { entries, nextCursor, loadingPage, loadingMore, canLoadMore, loadError, loadMoreError, reload, loadMore };
}

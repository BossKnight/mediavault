import { useEffect, useRef, useState } from "react";
import { fetchCatalogPage, fetchMore } from "@/features/catalog/entry-requests";
import { LIST_NAMES } from "@/lib/added-notice";
import { clearSavedPages, readSavedPages, savePages } from "@/lib/list-return";
import type { CatalogFilters } from "@/features/catalog/use-catalog-filters";
import { FILTER_KEYS, type CatalogEntry, type OwnershipStatus, type SectionFilter } from "@/types/media";

function listParams(ownership: OwnershipStatus, { q, mediaType, choices, sort, descending }: CatalogFilters): URLSearchParams {
  const params = new URLSearchParams({ ownership, mediaType, sort });
  if (descending) params.set("dir", "desc");
  if (q) params.set("q", q);
  for (const key of FILTER_KEYS) {
    const choice = choices[key];
    if (choice) params.set(key, choice);
  }
  return params;
}

interface CatalogPagesOptions {
  ownership: OwnershipStatus;
  filters: CatalogFilters;
  initialEntries: CatalogEntry[];
  initialNextCursor: string | null;
  initialFilters?: SectionFilter[];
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
  initialFilters,
}: CatalogPagesOptions) {
  const listKey = listParams(ownership, filters).toString();
  const [initialPages] = useState(
    () => readSavedPages(listKey) ?? { entries: initialEntries, nextCursor: initialNextCursor, filters: initialFilters },
  );
  const [entries, setEntries] = useState(initialPages.entries);
  const [nextCursor, setNextCursor] = useState(initialPages.nextCursor);
  // With their section, since a new one keeps the last one's until it loads.
  const [narrowed, setNarrowed] = useState({ mediaType: filters.mediaType, filters: initialPages.filters });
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

  async function loadFromStart(params: URLSearchParams) {
    const { mediaType } = filters;
    const signal = startRequest();
    setLoadingPage(true);
    setLoadingMore(false);
    setLoadError(null);
    setLoadMoreError(null);
    try {
      const page = await fetchCatalogPage(params, signal);
      if (signal.aborted) return;
      setEntries(page.entries);
      setNextCursor(page.nextCursor);
      setNarrowed({ mediaType, filters: page.filters });
    } catch {
      if (!signal.aborted) setLoadError(`Couldn't load your ${LIST_NAMES[ownership]}. Try again.`);
    } finally {
      if (!signal.aborted) setLoadingPage(false);
    }
  }

  const reload = () => loadFromStart(listParams(ownership, filters));

  /** Fetches everything loaded so far again, so the list keeps its length and place. */
  function refreshLoaded() {
    const params = listParams(ownership, filters);
    params.set("limit", String(entries.length));
    return loadFromStart(params);
  }

  // While page one is loading or failed, the cursor belongs to the old filters.
  const canLoadMore = !loadingMore && !loadingPage && !loadError;

  /** Adds the next page, or at least `count` entries, and returns the whole list. Null when it couldn't. */
  async function loadMore(count?: number): Promise<CatalogEntry[] | null> {
    if (!nextCursor || !canLoadMore) return null;
    const signal = startRequest();
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const page = await fetchMore(listParams(ownership, filters), { entries, nextCursor }, count, signal);
      if (signal.aborted) return null;
      const withPage = (current: CatalogEntry[]) => (page.isWholeList ? page.entries : [...current, ...page.entries]);
      setEntries(withPage);
      setNextCursor(page.nextCursor);
      return withPage(entries);
    } catch {
      if (!signal.aborted) setLoadMoreError("Couldn't load more items.");
      return null;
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
  }, [listKey]);

  // Used once: later visits should show the list as it is by then.
  useEffect(clearSavedPages, []);

  useEffect(() => () => latestRequest.current?.abort(), []);

  return {
    listKey,
    entries,
    nextCursor,
    narrowedFilters: narrowed.mediaType === filters.mediaType ? narrowed.filters : undefined,
    loadingPage,
    loadingMore,
    canLoadMore,
    loadError,
    loadMoreError,
    reload,
    refreshLoaded,
    loadMore,
    saveForReturn: () => savePages(listKey, { entries, nextCursor, filters: narrowed.filters }),
  };
}

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  DEFAULT_SECTION,
  defaultSort,
  readPlatformParam,
  readSectionParam,
  readSectionSort,
} from "@/lib/catalog-params";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import type { CatalogSort, MediaType, OwnershipStatus } from "@/types/media";

export interface CatalogFilters {
  q: string;
  // The section on screen: movies, TV shows, games, books and comics are kept apart.
  mediaType: MediaType;
  // A game platform, a disc format, or a book's kind; null for all of them.
  platform: string | null;
  sort: CatalogSort;
}

/**
 * A list's section, search, platform and sort, kept in the URL. `applied` holds the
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
  const [platform, setPlatform] = useState(() =>
    readPlatformParam(searchParams.get("format"), ownership, mediaType),
  );
  const [sort, setSort] = useState<CatalogSort>(() =>
    readSectionSort(searchParams.get("sort"), ownership, mediaType),
  );
  const q = useDebouncedValue(search, 300).trim();

  useEffect(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (mediaType !== DEFAULT_SECTION) params.set("type", mediaType);
    if (platform) params.set("format", platform);
    if (sort !== defaultSort(mediaType)) params.set("sort", sort);

    const query = params.toString();
    // Even an unchanged replace makes the server render the page again.
    if (query === currentQuery) return;
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [q, mediaType, platform, sort, currentQuery, pathname, router]);

  function setMediaType(next: MediaType) {
    if (next === mediaType) return;
    setMediaTypeState(next);
    setPlatform(null);
    // A sort the user didn't pick shouldn't follow them out of its section.
    setSort((current) => readSectionSort(current === defaultSort(mediaType) ? null : current, ownership, next));
  }

  function clearFilters() {
    setSearch("");
    setPlatform(null);
  }

  const applied: CatalogFilters = { q, mediaType, platform, sort };
  return { search, setSearch, setMediaType, setPlatform, setSort, clearFilters, applied };
}

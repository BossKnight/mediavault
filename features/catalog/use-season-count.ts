import { useEffect, useState } from "react";
import type { UnifiedSearchResult } from "@/types/media";

/**
 * How many seasons a picked show has, looked up because search results don't
 * say. `undefined` while looking, `null` when the lookup failed.
 */
export function useSeasonCount(selected: UnifiedSearchResult): number | null | undefined {
  const [count, setCount] = useState<number | null | undefined>(selected.seasonCount);
  const needsLookup = selected.mediaType === "TV" && selected.seasonCount === undefined;
  const { source, externalId } = selected;

  useEffect(() => {
    if (!needsLookup) return;
    const controller = new AbortController();

    async function lookUp() {
      const params = new URLSearchParams({ source, type: "tv", id: externalId });
      try {
        const response = await fetch(`/api/search/details?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Season lookup failed");
        const data = (await response.json()) as { result: UnifiedSearchResult | null };
        if (!controller.signal.aborted) setCount(data.result?.seasonCount ?? null);
      } catch {
        // The picker takes typed season numbers instead.
        if (!controller.signal.aborted) setCount(null);
      }
    }

    void lookUp();
    return () => controller.abort();
  }, [needsLookup, source, externalId]);

  return count;
}

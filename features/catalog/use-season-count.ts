import { useEffect, useState } from "react";
import type { UnifiedSearchResult } from "@/types/media";

type ShowReference = Pick<UnifiedSearchResult, "source" | "externalId" | "mediaType" | "seasonCount">;

/**
 * How many seasons a show has, looked up because neither search results nor
 * saved entries say. `undefined` while looking, `null` when the lookup failed.
 */
export function useSeasonCount(show: ShowReference): number | null | undefined {
  const [count, setCount] = useState<number | null | undefined>(show.seasonCount);
  const needsLookup = show.mediaType === "TV" && show.seasonCount === undefined;
  const { source, externalId } = show;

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
        // The picker offers a first few seasons, and more on request.
        if (!controller.signal.aborted) setCount(null);
      }
    }

    void lookUp();
    return () => controller.abort();
  }, [needsLookup, source, externalId]);

  return count;
}

import { useEffect, useState } from "react";
import type { UnifiedSearchResult } from "@/types/media";

export type TitleReference = Pick<UnifiedSearchResult, "source" | "externalId" | "mediaType">;

/**
 * A title's full details, for what neither search results nor saved entries
 * have. `undefined` while looking, `null` when there are none, they
 * aren't `wanted`, or the item was added by hand.
 */
export function useTitleDetails(title: TitleReference, wanted: boolean): UnifiedSearchResult | null | undefined {
  const [details, setDetails] = useState<UnifiedSearchResult | null>();
  const { source, externalId, mediaType } = title;
  const enabled = wanted && source !== "MANUAL";

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();

    async function lookUp() {
      const params = new URLSearchParams({ source, type: mediaType.toLowerCase(), id: externalId });
      try {
        const response = await fetch(`/api/search/details?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Details lookup failed");
        const data = (await response.json()) as { result: UnifiedSearchResult | null };
        if (!controller.signal.aborted) setDetails(data.result ?? null);
      } catch {
        // The pickers offer a first few choices, and more on request.
        if (!controller.signal.aborted) setDetails(null);
      }
    }

    void lookUp();
    return () => controller.abort();
  }, [enabled, source, externalId, mediaType]);

  return enabled ? details : null;
}

import { type TitleReference, useTitleDetails } from "@/features/catalog/use-title-details";
import type { UnifiedSearchResult } from "@/types/media";

type ShowReference = TitleReference & Pick<UnifiedSearchResult, "seasonCount">;

/** How many seasons a show has. `undefined` while looking, `null` when the lookup failed. */
export function useSeasonCount(show: ShowReference): number | null | undefined {
  const details = useTitleDetails(show, show.mediaType === "TV" && show.seasonCount === undefined);
  if (show.seasonCount !== undefined) return show.seasonCount;
  return details === undefined ? undefined : (details?.seasonCount ?? null);
}

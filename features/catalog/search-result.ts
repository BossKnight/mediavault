import { summarizePlatforms } from "@/lib/platforms";
import type { UnifiedSearchResult } from "@/types/media";

/** Identifies a search result across searches (and its saved entry). */
export const resultKey = (result: Pick<UnifiedSearchResult, "source" | "mediaType" | "externalId">) =>
  `${result.source}:${result.mediaType}:${result.externalId}`;

/** "2004 · GameCube": the year, plus a game's platforms to tell releases apart. */
export function resultMeta(result: UnifiedSearchResult): string {
  const year = result.releaseDate?.slice(0, 4) ?? "Unknown year";
  const platforms = summarizePlatforms(result.availablePlatforms);
  return platforms ? `${year} · ${platforms}` : year;
}

import { summarizePlatforms } from "@/lib/platforms";
import type { ComicInfo, UnifiedSearchResult } from "@/types/media";

/** Identifies a search result across searches (and its saved entry). */
export const resultKey = (result: Pick<UnifiedSearchResult, "source" | "mediaType" | "externalId">) =>
  `${result.source}:${result.mediaType}:${result.externalId}`;

/** "1963 series": runs that share a name are told apart by when they started. */
const comicSeries = ({ seriesStartYear }: ComicInfo) => (seriesStartYear ? `${seriesStartYear} series` : null);

/** "2004 · GameCube": the year, plus a game's platforms or a comic's series and publisher to tell releases apart. */
export function resultMeta(result: UnifiedSearchResult): string {
  const year = result.releaseDate?.slice(0, 4) ?? "Unknown year";
  if (result.comic) return [year, comicSeries(result.comic), result.comic.publisher].filter(Boolean).join(" · ");
  const platforms = summarizePlatforms(result.availablePlatforms);
  return platforms ? `${year} · ${platforms}` : year;
}

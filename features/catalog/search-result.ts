import { summarizePlatforms } from "@/lib/platforms";
import type { ComicInfo, UnifiedSearchResult } from "@/types/media";

/** Identifies a search result across searches (and its saved entry). */
export const resultKey = (result: Pick<UnifiedSearchResult, "source" | "mediaType" | "externalId">) =>
  `${result.source}:${result.mediaType}:${result.externalId}`;

/** "1963 series": runs that share a name are told apart by when they started. */
const comicSeries = ({ seriesStartYear }: ComicInfo) => (seriesStartYear ? `${seriesStartYear} series` : null);

// Enough to tell a game show's many versions apart.
const MAX_PLATFORMS = 6;

const countVolumes = (count: number) => (count === 1 ? "1 volume" : `${count} volumes`);

/** "2004 · GameCube": the year, plus a game's platforms or a comic's kind or series and publisher, or a manga's publisher and volumes, to tell releases apart. */
export function resultMeta(result: UnifiedSearchResult): string {
  const year = result.releaseDate?.slice(0, 4) ?? "Unknown year";
  if (result.mediaType === "MANGA") {
    const { volumeNumber, volumeCount } = result;
    const volumes = volumeNumber === undefined ? volumeCount && countVolumes(volumeCount) : `Volume ${volumeNumber}`;
    return [year, result.isAdult && "Adult", result.comic?.publisher, volumes].filter(Boolean).join(" · ");
  }
  if (result.comic) {
    // A graphic novel can share its name with the series it collects.
    const kind = result.isGraphicNovel ? "Graphic novel" : comicSeries(result.comic);
    return [year, kind, result.comic.publisher, result.variant?.name].filter(Boolean).join(" · ");
  }
  if (result.isAdult) return `${year} · Adult`;
  const platforms = summarizePlatforms(result.availablePlatforms, MAX_PLATFORMS);
  return [year, result.isJapaneseRelease && "Japan", platforms].filter(Boolean).join(" · ");
}

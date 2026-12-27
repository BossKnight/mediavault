import type { MediaType, UnifiedSearchResult } from "@/types/media";
import { searchGames } from "./game-search";
import { searchTmdb } from "./tmdb";
import { searchVerseDb, searchVerseDbManga } from "./versedb";
import { searchOpenLibrary } from "./openlibrary";

export { lookupMediaDetails } from "./media-details";
export type { UnifiedSearchResult };

/**
 * Unified entry point for the discovery search flow. Proxies to the
 * appropriate external provider based on media type and returns normalized
 * results, so the rest of the app never has to know TMDB, RAWG, IGDB,
 * Open Library, or VerseDB exist. Games on `platform` come first among those
 * with the same title.
 */
export async function searchMedia(
  query: string,
  mediaType: MediaType,
  platform?: string,
): Promise<UnifiedSearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  switch (mediaType) {
    case "MOVIE":
      return searchTmdb(trimmed, "MOVIE");
    case "TV":
      return searchTmdb(trimmed, "TV");
    case "GAME":
      return searchGames(trimmed, platform);
    case "BOOK":
      return searchOpenLibrary(trimmed);
    case "COMIC":
      return searchVerseDb(trimmed);
    case "MANGA":
      return searchVerseDbManga(trimmed);
  }
}

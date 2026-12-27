import type { MediaType, MetadataSource, UnifiedSearchResult } from "@/types/media";
import { isIsbn } from "@/lib/isbn";
import { searchGames } from "./game-search";
import { isVersionId, rawgIdOf, versionsOf } from "./game-versions";
import { findBoxDetails } from "./igdb";
import { isIgdbConfigured } from "./igdb-client";
import { getIgdbDetails } from "./igdb-games";
import { getTmdbDetails, searchTmdb } from "./tmdb";
import { getRawgDetails } from "./rawg";
import { getVerseDbIssue, getVerseDbSeries, searchVerseDb, searchVerseDbManga } from "./versedb";
import { getOpenLibraryWork, lookupIsbn, searchOpenLibrary } from "./openlibrary";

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

// Open Library work ids, e.g. "OL45804W". Other Open Library ids in the
// catalog are editions ("OL7353617M") or "ISBN-..." from a barcode scan,
// both looked up by ISBN.
const OPEN_LIBRARY_WORK_ID = /^OL\d+W$/;

/** RAWG's art is wide promo art and it has no series, so a game's cover and series come from IGDB. */
async function withBoxDetails(game: UnifiedSearchResult | null): Promise<UnifiedSearchResult | null> {
  if (!game || !isIgdbConfigured()) return game;
  try {
    const found = await findBoxDetails(game);
    // Without a match the series stays unknown, so a refresh can't blank one found before.
    if (!found) return game;
    return {
      ...game,
      ...found,
      creator: game.creator ?? found.creator,
      publisher: game.publisher ?? found.publisher,
      // RAWG's ESRB ratings are often wrong, such as Adults Only for a Mature game.
      esrbRating: found.esrbRating ?? game.esrbRating,
    };
  } catch (error) {
    // A missing cover or series isn't worth failing over. The daily update tries again.
    console.warn(`Couldn't find a box cover and series for RAWG ${game.externalId}`, error);
    return game;
  }
}

async function getGameDetails(externalId: string): Promise<UnifiedSearchResult | null> {
  const game = await getRawgDetails(rawgIdOf(externalId));
  if (!game || !isVersionId(externalId)) return withBoxDetails(game);
  return withBoxDetails(versionsOf(game).find((version) => version.externalId === externalId) ?? null);
}

/**
 * The provider's current metadata for one stored title, used to create and
 * refresh the shared MediaItem from the provider rather than from whatever
 * the client sent. Returns null when the provider has no such title, or
 * answers with a different one; throws when the provider can't be reached
 * or isn't configured.
 */
export async function lookupMediaDetails(item: {
  source: MetadataSource;
  externalId: string;
  mediaType: MediaType;
  isbn?: string | null;
}): Promise<UnifiedSearchResult | null> {
  let result: UnifiedSearchResult | null;
  switch (item.source) {
    case "MANUAL":
      return null;
    case "TMDB":
      if (item.mediaType !== "MOVIE" && item.mediaType !== "TV") return null;
      result = await getTmdbDetails(item.externalId, item.mediaType);
      break;
    case "RAWG":
      if (item.mediaType !== "GAME") return null;
      result = await getGameDetails(item.externalId);
      break;
    case "IGDB":
      if (item.mediaType !== "GAME") return null;
      result = await getIgdbDetails(item.externalId);
      break;
    case "VERSEDB":
      // A comic is one issue there, and a manga a whole series.
      if (item.mediaType === "COMIC") result = await getVerseDbIssue(item.externalId);
      else if (item.mediaType === "MANGA") result = await getVerseDbSeries(item.externalId);
      else return null;
      break;
    case "OPENLIBRARY": {
      // A graphic novel VerseDB can't find by ISBN is an Open Library book.
      if (item.mediaType !== "BOOK" && item.mediaType !== "COMIC") return null;
      if (OPEN_LIBRARY_WORK_ID.test(item.externalId)) {
        result = await getOpenLibraryWork(item.externalId);
        break;
      }
      const isbn = (
        item.externalId.startsWith("ISBN-") ? item.externalId.slice("ISBN-".length) : (item.isbn ?? "")
      )
        .replace(/[^0-9Xx]/g, "")
        .toUpperCase();
      if (!isIsbn(isbn)) throw new Error(`No ISBN to look up Open Library edition ${item.externalId}`);
      const book = await lookupIsbn(isbn);
      result = book && { ...book, mediaType: item.mediaType };
      break;
    }
  }
  return result && result.externalId === item.externalId && result.mediaType === item.mediaType
    ? result
    : null;
}

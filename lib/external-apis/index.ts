import type { MediaType, MetadataSource, UnifiedSearchResult } from "@/types/media";
import { isIsbn } from "@/lib/isbn";
import { isVersionId, rawgIdOf, separateVersions, versionsOf } from "./game-versions";
import { findBoxCover, findBoxCoversByName, isIgdbConfigured } from "./igdb";
import { getTmdbDetails, searchTmdb } from "./tmdb";
import { getRawgDetails, searchRawg } from "./rawg";
import { getVerseDbIssue, getVerseDbSeries, searchVerseDb, searchVerseDbManga } from "./versedb";
import { getOpenLibraryWork, lookupIsbn, searchOpenLibrary } from "./openlibrary";

export type { UnifiedSearchResult };

/**
 * Unified entry point for the discovery search flow. Proxies to the
 * appropriate external provider based on media type and returns normalized
 * results, so the rest of the app never has to know TMDB, RAWG, Open
 * Library, or VerseDB exist.
 */
export async function searchMedia(
  query: string,
  mediaType: MediaType,
): Promise<UnifiedSearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  switch (mediaType) {
    case "MOVIE":
      return searchTmdb(trimmed, "MOVIE");
    case "TV":
      return searchTmdb(trimmed, "TV");
    case "GAME":
      return withVersionCovers(separateVersions(await searchRawg(trimmed), trimmed));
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

/** RAWG's art is wide promo art, so a game's cover comes from IGDB when it has one. */
async function withBoxCover(game: UnifiedSearchResult | null): Promise<UnifiedSearchResult | null> {
  if (!game || !isIgdbConfigured()) return game;
  try {
    return { ...game, coverUrl: (await findBoxCover(game)) ?? game.coverUrl };
  } catch (error) {
    // A missing cover isn't worth failing over. The daily update tries again.
    console.warn(`Couldn't find a box cover for RAWG ${game.externalId}`, error);
    return game;
  }
}

/** RAWG's art shows a game's versions together, so each one's cover can only come from IGDB. */
async function withVersionCovers(games: UnifiedSearchResult[]): Promise<UnifiedSearchResult[]> {
  const versions = games.filter(({ externalId }) => isVersionId(externalId));
  if (versions.length === 0 || !isIgdbConfigured()) return games;
  try {
    const covers = await findBoxCoversByName(versions);
    const coverById = new Map(versions.map(({ externalId }, index) => [externalId, covers[index] ?? null]));
    return games.map((game) => ({ ...game, coverUrl: coverById.get(game.externalId) ?? game.coverUrl }));
  } catch (error) {
    console.warn("Couldn't find box covers for game versions", error);
    return games;
  }
}

async function getGameDetails(externalId: string): Promise<UnifiedSearchResult | null> {
  const game = await getRawgDetails(rawgIdOf(externalId));
  if (!game || !isVersionId(externalId)) return withBoxCover(game);
  const version = versionsOf(game).find((candidate) => candidate.externalId === externalId);
  if (!version) return null;
  const [withCover] = await withVersionCovers([version]);
  return withCover ?? version;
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
    case "TMDB":
      if (item.mediaType !== "MOVIE" && item.mediaType !== "TV") return null;
      result = await getTmdbDetails(item.externalId, item.mediaType);
      break;
    case "RAWG":
      if (item.mediaType !== "GAME") return null;
      result = await getGameDetails(item.externalId);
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

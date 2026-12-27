import { isIsbn } from "@/lib/isbn";
import type { MediaType, MetadataSource, UnifiedSearchResult } from "@/types/media";
import { isVersionId, rawgIdOf, versionsOf } from "./game-versions";
import { findBoxDetails } from "./igdb";
import { isIgdbConfigured } from "./igdb-client";
import { getIgdbDetails } from "./igdb-games";
import { getOpenLibraryWork, lookupIsbn } from "./openlibrary";
import { getRawgDetails } from "./rawg";
import { getTmdbDetails } from "./tmdb";
import { getVerseDbIssue, getVerseDbSeries } from "./versedb";

interface StoredTitle {
  source: MetadataSource;
  externalId: string;
  mediaType: MediaType;
  isbn?: string | null;
}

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

// Open Library work ids, e.g. "OL45804W". Other Open Library ids in the
// catalog are editions ("OL7353617M") or "ISBN-..." from a barcode scan,
// both looked up by ISBN.
const OPEN_LIBRARY_WORK_ID = /^OL\d+W$/;

/** The ISBN in an edition's id, or else the one stored with it. */
function editionIsbn({ externalId, isbn }: StoredTitle): string {
  const text = externalId.startsWith("ISBN-") ? externalId.slice("ISBN-".length) : (isbn ?? "");
  return text.replace(/[^0-9Xx]/g, "").toUpperCase();
}

async function getOpenLibraryDetails(item: StoredTitle): Promise<UnifiedSearchResult | null> {
  if (OPEN_LIBRARY_WORK_ID.test(item.externalId)) return getOpenLibraryWork(item.externalId);
  const isbn = editionIsbn(item);
  if (!isIsbn(isbn)) throw new Error(`No ISBN to look up Open Library edition ${item.externalId}`);
  const book = await lookupIsbn(isbn);
  return book && { ...book, mediaType: item.mediaType };
}

async function getDetails(item: StoredTitle): Promise<UnifiedSearchResult | null> {
  const { source, externalId, mediaType } = item;
  switch (source) {
    case "MANUAL":
      return null;
    case "TMDB":
      return mediaType === "MOVIE" || mediaType === "TV" ? getTmdbDetails(externalId, mediaType) : null;
    case "RAWG":
      return mediaType === "GAME" ? getGameDetails(externalId) : null;
    case "IGDB":
      return mediaType === "GAME" ? getIgdbDetails(externalId) : null;
    case "VERSEDB":
      // A comic is one issue there, and a manga a whole series.
      if (mediaType === "COMIC") return getVerseDbIssue(externalId);
      return mediaType === "MANGA" ? getVerseDbSeries(externalId) : null;
    case "OPENLIBRARY":
      // A graphic novel VerseDB can't find by ISBN is an Open Library book.
      return mediaType === "BOOK" || mediaType === "COMIC" ? getOpenLibraryDetails(item) : null;
  }
}

/**
 * The provider's current metadata for one stored title, used to create and
 * refresh the shared MediaItem from the provider rather than from whatever
 * the client sent. Returns null when the provider has no such title, or
 * answers with a different one; throws when the provider can't be reached
 * or isn't configured.
 */
export async function lookupMediaDetails(item: StoredTitle): Promise<UnifiedSearchResult | null> {
  const result = await getDetails(item);
  return result && result.externalId === item.externalId && result.mediaType === item.mediaType ? result : null;
}

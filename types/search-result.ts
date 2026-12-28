import type { Credit, MediaType, MetadataSource, SavedTitle } from "@/types/media";
import type {
  ComicInfo,
  ComicVariant,
  KeyReason,
  PlatformScore,
  PublicationDetails,
  ScreenDetails,
} from "@/types/media-details";

/**
 * A single search result, normalized from whichever external provider
 * produced it. This is the shape every provider adapter must return, and the
 * shape the "Add Item" flow works with before anything is persisted.
 */
export interface UnifiedSearchResult {
  source: MetadataSource;
  externalId: string;
  mediaType: MediaType;
  title: string;
  releaseDate: string | null; // ISO date string, e.g. "2010-07-16"
  coverUrl: string | null;
  overview: string | null;
  genres: string[];
  creator: string | null;
  // Book only: carried through so a barcode-scanned title round-trips
  // straight to the catalog with its ISBN attached.
  isbn?: string | null;
  // Books, comics and manga only: the copy's format, when the source or barcode settles it
  // (lib/known-format.ts). Preselected when adding. Not stored on the title.
  knownFormat?: string;
  // Books only, from a scan: the user's own entry for this book, added by title and
  // so without an ISBN. Not stored.
  ownedEntryId?: string;
  // The user's own entry for this title, when there is one. Not stored.
  saved?: SavedTitle;
  // Movies and TV only, from the details lookup: links to IMDb's data.
  imdbId?: string | null;
  screen?: ScreenDetails;
  // Movies and games only, from the details lookup: TMDB's collection or IGDB's series, or empty for none.
  seriesName?: string;
  // Games only, from the details lookup: when the game first came out, on any platform.
  originalReleaseDate?: string | null;
  // Games only, from the details lookup. A comic's is in `comic` or `publication`.
  publisher?: string | null;
  // Games only, from the details lookup.
  esrbRating?: string | null;
  metacriticScores?: PlatformScore[];
  // Metacritic's score for the game as a whole.
  metacriticScore?: number | null;
  // Books only, from the details lookup: every author, and the subtitle if the title doesn't include it.
  authors?: string[];
  subtitle?: string | null;
  // Comics and manga only. The key facts and creators come from the details lookup;
  // search results don't have them.
  comic?: ComicInfo;
  // From the details lookup. The publisher is here only when `comic` isn't, as for an Open Library book.
  publication?: PublicationDetails & { publisher?: string | null };
  keyReasons?: KeyReason[];
  creators?: Credit[];
  // Comics only, from the details lookup: the provider's ids of the issues it collects. Not stored.
  collectedIds?: string[];
  // Comics only: the other covers it was sold with, from the details lookup, and
  // the one a barcode names. Neither is stored on the title.
  variants?: ComicVariant[];
  variant?: ComicVariant;
  // Comics only: a graphic novel or collected edition, not a single issue.
  // Labels search results. Not stored (the catalog API ignores it).
  isGraphicNovel?: boolean;
  // Movies, TV and manga: left out of ordinary searches. Labels
  // search results. Not stored (the catalog API ignores it).
  isAdult?: boolean;
  // Manga only: how many volumes the search found, the released ones from the
  // details lookup, and the one a barcode names. None are stored on the title.
  volumeCount?: number;
  volumes?: number[];
  volumeNumber?: number;
  // Game only: the platforms it was released on, offered as choices when
  // adding it. Not stored (the catalog API ignores it).
  availablePlatforms?: string[];
  // Game only: set when this is the release sold in Japan under another title.
  // Labels search results. Not stored either.
  isJapaneseRelease?: boolean;
  // TV only, from the details lookup (search results don't have it): how
  // many seasons to offer when adding the show. Not stored either.
  seasonCount?: number;
}

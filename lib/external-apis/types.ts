// Minimal shapes for the slices of the TMDB, RAWG, Open Library, Google Books,
// and VerseDB payloads we actually use. These are intentionally partial: we only
// declare the fields the normalizer reads, not the full API response.

export interface TmdbMovieResult {
  id: number;
  title?: string; // movies
  name?: string; // tv shows
  release_date?: string; // movies
  first_air_date?: string; // tv shows
  overview?: string | null;
  poster_path?: string | null;
  genre_ids?: number[];
}

export interface TmdbSearchResponse {
  results: TmdbMovieResult[];
}

// TMDB's /find/{imdb id} endpoint (findPersonPhoto).
export interface TmdbFindResponse {
  person_results?: { profile_path?: string | null }[];
}

// TMDB's /movie/{id} and /tv/{id} details endpoints (getTmdbDetails). Genres
// come back as objects here, not the ids search results use.
export interface TmdbDetails extends Omit<TmdbMovieResult, "genre_ids"> {
  genres?: { name: string }[];
  // TV only: how many seasons the show has aired (or announced).
  number_of_seasons?: number | null;
  external_ids?: { imdb_id?: string | null; tvdb_id?: number | null; wikidata_id?: string | null };
  original_title?: string; // movies
  original_name?: string; // tv shows
  tagline?: string | null;
  backdrop_path?: string | null;
  runtime?: number | null; // movies
  production_companies?: { name: string }[];
  production_countries?: { name: string }[];
  // Movies only: each country's releases, with a rating on some of them.
  release_dates?: {
    results: { iso_3166_1: string; release_dates: { certification?: string; type?: number }[] }[];
  };
  // TV only. TMDB no longer fills in episode_run_time for many shows.
  episode_run_time?: number[];
  "season/1"?: { episodes?: { runtime?: number | null }[] };
  networks?: { name: string }[];
  status?: string;
  content_ratings?: { results: { iso_3166_1: string; rating?: string }[] };
  // The language it was made in, such as "ja".
  original_language?: string;
  // Movies only: the series it belongs to.
  belongs_to_collection?: { name?: string | null } | null;
}

export interface TmdbEpisode {
  id: number;
  episode_number: number;
  name?: string | null;
  overview?: string | null;
  air_date?: string | null;
  runtime?: number | null;
}

// Listed in a show's details without its episodes, and on its own with them.
export interface TmdbSeason {
  id: number;
  season_number: number;
  name?: string | null;
  overview?: string | null;
  air_date?: string | null;
  poster_path?: string | null;
  episodes?: TmdbEpisode[];
}

// A show's details with some of its seasons appended.
export type TmdbShowSeasons = { seasons?: TmdbSeason[] } & { [season: `season/${number}`]: TmdbSeason | undefined };

// One of a show's alternate episode orders. Its episodes come only when it's asked for by id.
export interface TmdbEpisodeOrder {
  id: string;
  type: number;
  groups?: { name?: string | null; episodes?: { id: number; order: number }[] }[];
}

// RAWG's /games search endpoint (searchRawg) has no description or
// developer; only the /games/{id} details endpoint below does.
export interface RawgGame {
  id: number;
  name: string;
  released?: string | null;
  background_image?: string | null;
  genres?: { name: string }[];
  // Every platform the game was released on.
  platforms?: { platform: { name: string } }[] | null;
}

export interface RawgSearchResponse {
  results: RawgGame[];
}

// RAWG's /games/{id} details endpoint (getRawgDetails).
export interface RawgGameDetails extends RawgGame {
  description_raw?: string | null;
  developers?: { name: string }[];
  publishers?: { name: string }[];
  esrb_rating?: { name: string } | null;
  metacritic?: number | null;
  metacritic_platforms?: { metascore: number; platform?: { name: string } | null }[] | null;
}

// Open Library's /search.json endpoint (searchOpenLibrary). Each "doc" is a
// work, not a specific edition; there's no ISBN here, only the ISBN
// endpoint below returns one.
export interface OpenLibrarySearchDoc {
  key: string; // e.g. "/works/OL45804W"
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  subject?: string[];
}

export interface OpenLibrarySearchResponse {
  docs: OpenLibrarySearchDoc[];
}

// Open Library's /api/books?jscmd=data endpoint (lookupIsbn): a single
// edition, keyed by "ISBN:{isbn}" in the response.
export interface OpenLibraryBookData {
  key?: string; // e.g. "/books/OL2724993M"
  title?: string;
  subtitle?: string;
  authors?: { name: string }[];
  publish_date?: string;
  publishers?: { name?: string }[];
  number_of_pages?: number;
  cover?: { small?: string; medium?: string; large?: string };
  subjects?: { name: string }[];
  // Used by some editions in place of the number: "160" or "xii, 160 p."
  pagination?: string;
}

// Open Library's /books/{id}.json and /works/{id}/editions.json endpoints.
export interface OpenLibraryEdition {
  title?: string;
  subtitle?: string;
  publish_date?: string;
  physical_format?: string;
  covers?: number[];
  works?: { key?: string }[];
}

export interface OpenLibraryEditionsResponse {
  entries?: OpenLibraryEdition[];
}

// Open Library's /api/books?jscmd=details endpoint: what a printing's own record
// has that jscmd=data leaves out. The languages and country are MARC codes.
export interface OpenLibraryEditionRecord {
  languages?: { key?: string }[]; // e.g. "/languages/eng"
  publish_country?: string; // e.g. "nyu"
  contributors?: { name?: string; role?: string }[];
  by_statement?: string;
  physical_format?: string; // e.g. "Mass Market Paperback", but often only "paperback"
  physical_dimensions?: string; // e.g. "7 x 4.2 x 1.2 inches"
}

export type OpenLibraryIsbnResponse<Book> = Record<string, Book>;

// Open Library's /works/{id}.json endpoint (getOpenLibraryWork): the same
// work a search result points at. Authors are only keys here; their names
// need a separate /authors/{id}.json call.
export interface OpenLibraryWork {
  title?: string;
  subtitle?: string;
  description?: string | { value?: string };
  covers?: number[];
  subjects?: string[];
  first_publish_date?: string;
  authors?: { author?: { key?: string } }[];
}

export interface OpenLibraryAuthor {
  name?: string;
}

// Google Books' /volumes endpoint, used to fill in what Open Library is
// missing for a given ISBN.
export interface GoogleBooksVolumeInfo {
  title?: string;
  subtitle?: string;
  authors?: string[];
  publishedDate?: string;
  publisher?: string;
  pageCount?: number;
  description?: string;
  imageLinks?: { thumbnail?: string };
  categories?: string[];
  language?: string;
  industryIdentifiers?: { identifier: string }[];
}

export interface GoogleBooksResponse {
  items?: { volumeInfo?: GoogleBooksVolumeInfo }[];
}

// The publisher on a series or an issue. Its logo needs /publishers/{id}.
export interface VerseDbPublisher {
  id?: number;
  name: string;
}

export interface VerseDbSeries {
  id?: number;
  name: string;
  start_year?: number | null;
  // "regular_series", "limited_series", "one_shot", "collected_edition",
  // "graphic_novel", "graphic_novel_series" or "special"; often null for foreign editions.
  publication_type?: string | null;
  // "TPB", "Hardcover", "Omnibus", "Deluxe", "Standard" or "Other"; often null.
  format?: string | null;
  cached_issues_count?: number | null;
  publisher_name?: string | null;
  cover_url?: string | null;
  is_nsfw?: boolean;
  language?: string | null;
  min_age?: number | null;
  // Details only.
  status?: string | null;
  // About the whole series, unlike an issue's solicitation.
  publisher_description?: string | null;
  publisher?: VerseDbPublisher | null;
  genres?: { id: number; name: string }[];
  imprint?: { name: string } | null;
}

// VerseDB's /issues?include=series search (searchVerseDb).
export interface VerseDbIssue {
  id: number;
  issue_number?: string | null;
  name?: string | null;
  release_date?: string | null;
  cover_date?: string | null;
  cover_url?: string | null;
  is_nsfw?: boolean;
  is_unreleased?: boolean;
  series?: VerseDbSeries | null;
}

// VerseDB's /issues/{id} endpoint, and a barcode or ISBN lookup that names
// one issue.
export interface VerseDbIssueDetails extends VerseDbIssue {
  solicitation?: string | null;
  isbn?: string | null;
  page_count?: number | null;
  min_age?: number | null;
  publisher?: VerseDbPublisher | null;
  creators?: { name: string; role?: string | null }[];
  characters?: { name: string }[];
  // The single issues a collection reprints.
  collects?: { id: number }[];
  key_issue_reasons?: { name: string }[];
}

// One of the issues sharing a barcode, from VerseDB's 409 answer.
export interface VerseDbBarcodeMatch {
  issue_id: number;
  series_id?: number | null;
  series_name: string;
  issue_number?: string | null;
  cover_url?: string | null;
  publisher_name?: string | null;
  release_date?: string | null;
  start_year?: number | null;
}

// From /issues/{id}/variants, and /lookup/{kind}/{code}, which names the id differently.
export interface VerseDbVariant {
  variant_id?: number | null;
  variant_name?: string | null;
  cover_url?: string | null;
  is_nsfw?: boolean;
}

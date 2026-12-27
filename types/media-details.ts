// What a title has besides the basics: details only some media types have.

/** Where a comic sits in its series. A manga entry is a whole series, so it has no issue number. */
export interface ComicInfo {
  seriesName: string;
  // Tells apart series that share a name, like the 1963 and 2018 runs of
  // The Amazing Spider-Man.
  seriesStartYear: number | null;
  // Text, since real issues are numbered "1/2", "700.1" and "1.MU".
  issueNumber: string | null;
  publisher: string | null;
}

/** Longest variant name. VerseDB's say who drew the cover, which shop sold it and how many were printed. */
export const MAX_VARIANT_NAME_LENGTH = 200;

/** A cover an issue was also sold with. */
export interface ComicVariant {
  name: string;
  coverUrl: string | null;
}

/** How a comic or manga was published. Each part is missing or null when the provider doesn't say. */
export interface PublicationDetails {
  // ISO dates. The cover date is the month printed on the cover, often later than the release.
  coverDate?: string | null;
  pageCount?: number | null;
  // A language code, such as "en".
  language?: string | null;
  // The youngest reader the publisher suggests.
  minAge?: number | null;
  publisherLogoUrl?: string | null;
  // Manga only: "Completed" or "Ongoing", how many volumes are out, and when they came out.
  seriesStatus?: string | null;
  volumeCount?: number | null;
  firstVolumeDate?: string | null;
  latestVolumeDate?: string | null;
  // Main characters first.
  characters?: string[];
  // The issue's own title, such as "Venom".
  storyTitle?: string | null;
  imprint?: string | null;
}

/** The jobs on a comic or manga the user can correct, in credit order. Manga often credit one artist for all the art. */
export const EDITABLE_JOBS = ["Writer", "Artist", "Penciller", "Inker", "Colorist", "Letterer"] as const;
export type EditableJob = (typeof EDITABLE_JOBS)[number];

/** The user's own names for the jobs they corrected. */
export type CreatorCorrections = Partial<Record<EditableJob, string[]>>;

/** What only movies and TV shows have. For a show, the runtime is one episode's and the studios are its networks. */
export interface ScreenDetails {
  runtimeMinutes: number | null;
  studios: string[];
  countries: string[];
  // A language code, such as "en".
  language: string | null;
  // The US audience rating, such as "PG-13" or "TV-MA".
  certification: string | null;
  // Only when it differs from the title.
  originalTitle: string | null;
  tagline: string | null;
  backdropUrl: string | null;
  tvdbId: string | null;
  wikidataId: string | null;
  // TV only.
  showStatus: (typeof SHOW_STATUSES)[number] | null;
}

/** The ones the details show or Edit changes. The rest wait on the server until something needs them. */
export type ShownScreenDetails = Omit<ScreenDetails, "tvdbId" | "wikidataId" | "showStatus"> & {
  showStatus: string | null;
};

/** Whether more of a show is coming. */
export const SHOW_STATUSES = ["Returning", "Ended"] as const;
export const MAX_RUNTIME_MINUTES = 9_999;
export const MAX_CERTIFICATION_LENGTH = 20;
export const MAX_TAGLINE_LENGTH = 300;
export const MAX_OUTLINE_LENGTH = 1_000;

export type KeyCategory = "FIRST_APPEARANCE" | "CAMEO" | "DEATH" | "ORIGIN" | "ICONIC_COVER" | "OTHER";

/** Every kind of key fact, in the order the app lists them. */
export const KEY_CATEGORIES: readonly KeyCategory[] = [
  "FIRST_APPEARANCE",
  "CAMEO",
  "DEATH",
  "ORIGIN",
  "ICONIC_COVER",
  "OTHER",
];

export const KEY_CATEGORY_LABELS: Record<KeyCategory, string> = {
  FIRST_APPEARANCE: "First appearances",
  CAMEO: "Cameos",
  DEATH: "Deaths",
  ORIGIN: "Origins",
  ICONIC_COVER: "Iconic cover",
  OTHER: "Also notable",
};

/** One reason collectors look for an issue. */
export interface KeyReason {
  category: KeyCategory;
  description: string;
}

/** A game's Metacritic score on one platform, 0 to 100. A type, since Prisma's JSON columns don't take interfaces. */
export type PlatformScore = { platform: string; score: number };

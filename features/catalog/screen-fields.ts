import { isSameList } from "@/features/catalog/book-fields";
import { automaticFields } from "@/features/catalog/detail-fields";
import type { CatalogEntry } from "@/types/media";

/** Corrections to a movie or TV show's details, as the API takes them. An empty list follows the automatic one. */
export interface ScreenCorrections {
  releaseDateOverride: string | null;
  runtimeOverride: number | null;
  ageRatingOverride: string | null;
  studiosOverride: string[];
  countriesOverride: string[];
  languageOverride: string | null;
  originalTitleOverride: string | null;
  taglineOverride: string | null;
  genresOverride: string[];
  // TV only.
  showStatusOverride?: string | null;
  englishTitle: string | null;
  outline: string | null;
}

type ScreenSource = Pick<CatalogEntry, "englishTitle" | "outline"> & {
  mediaItem: Pick<CatalogEntry["mediaItem"], "genres" | "screen">;
};

/** The fields only movies and TV shows have, as the form edits them. Empty for everything else. */
export const readScreenFields = ({ englishTitle, outline, mediaItem: { genres, screen } }: ScreenSource) => ({
  runtime: screen?.runtimeMinutes?.toString() ?? "",
  certification: screen?.certification ?? "",
  studios: screen?.studios ?? [],
  countries: screen?.countries ?? [],
  language: screen?.language ?? "",
  originalTitle: screen?.originalTitle ?? "",
  tagline: screen?.tagline ?? "",
  showStatus: screen?.showStatus ?? "",
  screenGenres: genres,
  englishTitle: englishTitle ?? "",
  outline: outline ?? "",
});

type ScreenFields = ReturnType<typeof readScreenFields>;

/** What the provider says, before any correction. */
export function automaticScreenFields({ mediaItem, automaticDetails, automaticScreen }: CatalogEntry): ScreenFields {
  const { genres, screen } = mediaItem;
  return readScreenFields({
    mediaItem: { genres: automaticDetails?.genres ?? genres, screen: screen && { ...screen, ...automaticScreen } },
  });
}

/** A field left blank, or matching the provider's, keeps following it. */
export function toScreenCorrections(
  fields: ScreenFields & { releaseDate: string },
  entry: CatalogEntry,
): ScreenCorrections {
  const automatic = { ...automaticScreenFields(entry), releaseDate: automaticFields(entry).releaseDate };
  const correctText = (
    field: "releaseDate" | "runtime" | "certification" | "language" | "originalTitle" | "tagline" | "showStatus",
  ) => {
    const value = fields[field].trim();
    return value === automatic[field] ? null : value || null;
  };
  const correctList = (field: "studios" | "countries" | "screenGenres") =>
    isSameList(fields[field], automatic[field]) ? [] : fields[field];
  const runtime = correctText("runtime");

  return {
    releaseDateOverride: correctText("releaseDate"),
    runtimeOverride: runtime ? Number(runtime) : null,
    ageRatingOverride: correctText("certification"),
    studiosOverride: correctList("studios"),
    countriesOverride: correctList("countries"),
    languageOverride: correctText("language"),
    originalTitleOverride: correctText("originalTitle"),
    taglineOverride: correctText("tagline"),
    genresOverride: correctList("screenGenres"),
    ...(entry.mediaItem.mediaType === "TV" && { showStatusOverride: correctText("showStatus") }),
    englishTitle: fields.englishTitle.trim() || null,
    outline: fields.outline.trim() || null,
  };
}

import type { MediaItem, UserMediaProgress } from "@prisma/client";
import type { CorrectableDetails } from "@/types/media";

type Corrections = Pick<
  UserMediaProgress,
  | "releaseDateOverride"
  | "developerOverride"
  | "publisherOverride"
  | "ageRatingOverride"
  | "genresOverride"
  | "overviewOverride"
>;
type Automatic = Pick<
  MediaItem,
  "mediaType" | "releaseDate" | "creator" | "publisher" | "esrbRating" | "genres" | "overview"
>;

/** When a title came out, as the user has it. */
export function correctedReleaseDate(row: {
  releaseDateOverride: Date | null;
  mediaItem: Pick<Automatic, "releaseDate">;
}): Date | null {
  return row.releaseDateOverride ?? row.mediaItem.releaseDate;
}

export function correctedGenres(row: { genresOverride: string[]; mediaItem: Pick<Automatic, "genres"> }): string[] {
  return row.genresOverride.length > 0 ? row.genresOverride : row.mediaItem.genres;
}

/**
 * A title's details with the user's corrections in place, and what the
 * provider says for each one corrected. Corrections live on the user's entry,
 * so refreshing the title never overwrites them.
 */
export function correctDetails(row: Corrections & { mediaItem: Automatic }): {
  details: CorrectableDetails;
  automaticDetails: Partial<CorrectableDetails>;
} {
  const { mediaItem } = row;
  const automatic: CorrectableDetails = {
    releaseDate: mediaItem.releaseDate?.toISOString() ?? null,
    // Empty once no provider knew a game's developer.
    creator: mediaItem.creator || null,
    genres: mediaItem.genres,
    overview: mediaItem.overview,
    ...(mediaItem.mediaType === "GAME" && {
      publisher: mediaItem.publisher || null,
      esrbRating: mediaItem.esrbRating || null,
    }),
  };
  const corrected: Partial<CorrectableDetails> = {
    ...(row.releaseDateOverride && { releaseDate: row.releaseDateOverride.toISOString() }),
    ...(row.developerOverride && { creator: row.developerOverride }),
    ...(row.publisherOverride && { publisher: row.publisherOverride }),
    ...(mediaItem.mediaType === "GAME" && row.ageRatingOverride && { esrbRating: row.ageRatingOverride }),
    ...(row.genresOverride.length > 0 && { genres: row.genresOverride }),
    ...(row.overviewOverride && { overview: row.overviewOverride }),
  };
  const automaticDetails = Object.fromEntries(
    Object.entries(automatic).filter(([detail]) => detail in corrected),
  ) as Partial<CorrectableDetails>;
  return { details: { ...automatic, ...corrected }, automaticDetails };
}

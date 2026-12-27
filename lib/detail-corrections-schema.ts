import { z } from "zod";
import { ESRB_RATINGS } from "@/lib/esrb-ratings";
import { nameListSchema } from "@/lib/name-list-schema";
import {
  MAX_GENRES,
  MAX_GENRE_LENGTH,
  MAX_OVERVIEW_LENGTH,
  MAX_PUBLISHER_LENGTH,
  MAX_SUBJECTS,
  MAX_SUBJECT_LENGTH,
  MAX_TITLE_LENGTH,
} from "@/types/media";

const correctedText = (name: string, maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, `Keep the ${name} under ${maxLength} characters`)
    .nullable()
    .transform((value) => value || null)
    .optional();

const EARLIEST_YEAR = 1950;

const releaseDateSchema = z.iso
  .date("Enter the full release date.")
  .refine((date) => Number(date.slice(0, 4)) >= EARLIEST_YEAR, `Enter a release date from ${EARLIEST_YEAR} on.`)
  .transform((date) => new Date(date));

/** Corrections to a title's details as the API accepts them, all but the overview and genres only for games. null follows the provider's value again. */
export const detailCorrectionFields = {
  releaseDateOverride: releaseDateSchema.nullable().optional(),
  developerOverride: correctedText("developer", MAX_PUBLISHER_LENGTH),
  publisherOverride: correctedText("publisher", MAX_PUBLISHER_LENGTH),
  ageRatingOverride: z.enum(ESRB_RATINGS, "Choose an ESRB rating from the list.").nullable().optional(),
  overviewOverride: correctedText("description", MAX_OVERVIEW_LENGTH),
  // Empty follows the provider's genres.
  genresOverride: nameListSchema("genre", MAX_GENRES, MAX_GENRE_LENGTH).optional(),
};

/** The same for a book. An empty list follows the provider's again. */
export const bookCorrectionFields = {
  subtitleOverride: correctedText("subtitle", MAX_TITLE_LENGTH),
  authorsOverride: nameListSchema("author").optional(),
  illustrators: nameListSchema("illustrator").optional(),
  subjectsOverride: nameListSchema("subject", MAX_SUBJECTS, MAX_SUBJECT_LENGTH).optional(),
  genresOverride: detailCorrectionFields.genresOverride,
};

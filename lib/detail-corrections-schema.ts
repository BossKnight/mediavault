import { z } from "zod";
import { BOOK_LANGUAGES } from "@/lib/book-origin";
import { ESRB_RATINGS } from "@/lib/esrb-ratings";
import { nameListSchema } from "@/lib/name-list-schema";
import {
  MAX_CERTIFICATION_LENGTH,
  MAX_GENRES,
  MAX_GENRE_LENGTH,
  MAX_OUTLINE_LENGTH,
  MAX_OVERVIEW_LENGTH,
  MAX_PUBLISHER_LENGTH,
  MAX_RUNTIME_MINUTES,
  MAX_SUBJECTS,
  MAX_SUBJECT_LENGTH,
  MAX_TAGLINE_LENGTH,
  MAX_TITLE_LENGTH,
  SHOW_STATUSES,
} from "@/types/media";

const correctedText = (name: string, maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, `Keep the ${name} under ${maxLength} characters`)
    .nullable()
    .transform((value) => value || null)
    .optional();

const FIRST_GAME_YEAR = 1950;
const FIRST_FILM_YEAR = 1888;

const releaseDateSchema = (earliestYear: number) =>
  z.iso
    .date("Enter the full release date.")
    .refine((date) => Number(date.slice(0, 4)) >= earliestYear, `Enter a release date from ${earliestYear} on.`)
    .transform((date) => new Date(date))
    .nullable()
    .optional();

/** Corrections to a game's details as the API accepts them. null follows the provider's value again. */
export const detailCorrectionFields = {
  releaseDateOverride: releaseDateSchema(FIRST_GAME_YEAR),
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

/** The same for a movie. */
export const movieCorrectionFields = {
  releaseDateOverride: releaseDateSchema(FIRST_FILM_YEAR),
  runtimeOverride: z
    .number()
    .int()
    .min(1, "Enter at least 1 minute.")
    .max(MAX_RUNTIME_MINUTES, `Enter at most ${MAX_RUNTIME_MINUTES} minutes.`)
    .nullable()
    .optional(),
  ageRatingOverride: correctedText("audience rating", MAX_CERTIFICATION_LENGTH),
  studiosOverride: nameListSchema("studio").optional(),
  countriesOverride: nameListSchema("country").optional(),
  languageOverride: z.enum(BOOK_LANGUAGES, "Choose a language from the list.").nullable().optional(),
  originalTitleOverride: correctedText("original title", MAX_TITLE_LENGTH),
  taglineOverride: correctedText("tagline", MAX_TAGLINE_LENGTH),
  genresOverride: detailCorrectionFields.genresOverride,
  englishTitle: correctedText("English title", MAX_TITLE_LENGTH),
  outline: correctedText("outline", MAX_OUTLINE_LENGTH),
};

/** The same for a TV show. */
export const showCorrectionFields = {
  ...movieCorrectionFields,
  showStatusOverride: z.enum(SHOW_STATUSES, "Choose a series status from the list.").nullable().optional(),
};

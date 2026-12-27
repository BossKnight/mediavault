import { z } from "zod";
import { ESRB_RATINGS } from "@/lib/esrb-ratings";
import { nameListSchema } from "@/lib/name-list-schema";
import { parsePublicationDate } from "@/lib/publication-date";
import {
  EDITABLE_JOBS,
  MAX_CHARACTERS,
  MAX_GENRES,
  MAX_GENRE_LENGTH,
  MAX_ISSUE_NUMBER_LENGTH,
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
// Comics are older than games.
const EARLIEST_COMIC_YEAR = 1900;

const releaseDateSchema = (earliestYear: number) =>
  z.iso
    .date("Enter the full release date.")
    .refine((date) => Number(date.slice(0, 4)) >= earliestYear, `Enter a release date from ${earliestYear} on.`)
    .transform((date) => new Date(date));

const coverDateSchema = z.string().transform((value, context) => {
  if (!value.trim()) return null;
  const date = parsePublicationDate(value);
  if (date) return new Date(date);
  context.addIssue("Enter the cover date like Jul 2006, or just the year.");
  return z.NEVER;
});

/** Corrections to a title's details as the API accepts them, all but the overview and genres only for games. null follows the provider's value again. */
export const detailCorrectionFields = {
  releaseDateOverride: releaseDateSchema(EARLIEST_YEAR).nullable().optional(),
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

/** The same for a comic or manga. A job left out, or without names, follows the provider's again. */
export const comicCorrectionFields = {
  releaseDateOverride: releaseDateSchema(EARLIEST_COMIC_YEAR).nullable().optional(),
  coverDateOverride: coverDateSchema.nullable().optional(),
  publisherOverride: detailCorrectionFields.publisherOverride,
  imprintOverride: correctedText("imprint", MAX_PUBLISHER_LENGTH),
  storyTitleOverride: correctedText("title", MAX_TITLE_LENGTH),
  issueNumberOverride: correctedText("issue number", MAX_ISSUE_NUMBER_LENGTH),
  seriesGroup: correctedText("series group", MAX_TITLE_LENGTH),
  genresOverride: detailCorrectionFields.genresOverride,
  charactersOverride: nameListSchema("character", MAX_CHARACTERS).optional(),
  creatorsOverride: z
    .partialRecord(z.enum(EDITABLE_JOBS), nameListSchema("creator"))
    .transform((jobs) => Object.fromEntries(Object.entries(jobs).filter(([, names]) => names.length > 0)))
    .optional(),
};

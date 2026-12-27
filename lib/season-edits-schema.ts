import { z } from "zod";
import { correctedText, FIRST_FILM_YEAR, releaseDateSchema, runtimeSchema } from "@/lib/detail-corrections-schema";
import { MAX_OVERVIEW_LENGTH, MAX_PART_NUMBER, MAX_TITLE_LENGTH } from "@/types/media";

const partFields = {
  rating: z.number().int().min(1).max(5).nullable().optional(),
  numberOverride: z
    .number()
    .int("Enter a whole number.")
    .min(0, "Enter a number from 0 on.")
    .max(MAX_PART_NUMBER, `Enter a number up to ${MAX_PART_NUMBER}.`)
    .nullable()
    .optional(),
  overviewOverride: correctedText("plot", MAX_OVERVIEW_LENGTH),
  airDateOverride: releaseDateSchema(FIRST_FILM_YEAR),
};

/** The user's rating of a season and corrections to it, as the API accepts them. null follows TMDB again. */
export const seasonEditSchema = z.object({
  ...partFields,
  nameOverride: correctedText("name", MAX_TITLE_LENGTH),
  coverUrlOverride: z.url({ protocol: /^https?$/, error: "Enter the cover's whole link, starting with https://." }).nullable().optional(),
});

/** The same for an episode. */
export const episodeEditSchema = z.object({
  ...partFields,
  nameOverride: correctedText("title", MAX_TITLE_LENGTH),
  runtimeOverride: runtimeSchema,
  originalTitle: correctedText("original title", MAX_TITLE_LENGTH),
  englishTitle: correctedText("English title", MAX_TITLE_LENGTH),
});

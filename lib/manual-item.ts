import { z } from "zod";
import type { MediaType, UnifiedSearchResult } from "@/types/media";

const MAX_TITLE_LENGTH = 200;
const JANUARY_FIRST = "-01-01";

/** An item the user is about to describe, for a title no provider lists. */
export function newManualItem(mediaType: MediaType, title: string): UnifiedSearchResult {
  return {
    source: "MANUAL",
    externalId: crypto.randomUUID(),
    mediaType,
    title,
    releaseDate: null,
    coverUrl: null,
    overview: null,
    genres: [],
    creator: null,
  };
}

/** Only the year is asked for, so it's stored the way providers that only know the year have it. */
export const yearToReleaseDate = (year: string) => (year ? `${year}${JANUARY_FIRST}` : null);

/** The year as typed so far, which can be fewer than four digits. */
export const releaseDateToYear = (releaseDate: string | null) => releaseDate?.replace(JANUARY_FIRST, "") ?? "";

export const manualItemSchema = z.object({
  externalId: z.uuid(),
  title: z
    .string()
    .trim()
    .min(1, "Enter a title.")
    .max(MAX_TITLE_LENGTH, `Use a title of up to ${MAX_TITLE_LENGTH} characters.`),
  releaseDate: z
    .string()
    .regex(/^[12]\d{3}-01-01$/, "Enter the year as four digits, like 1994.")
    .nullish(),
});

/**
 * What to store for an item added by hand. Titles are shared between users, so
 * the id includes the user's, which keeps the item theirs alone.
 */
export function manualItemDetails(
  userId: string,
  mediaType: MediaType,
  item: z.infer<typeof manualItemSchema>,
): UnifiedSearchResult {
  return {
    ...newManualItem(mediaType, item.title),
    externalId: `${userId}:${item.externalId}`,
    releaseDate: item.releaseDate ?? null,
  };
}

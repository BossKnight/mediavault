import { z } from "zod";
import { cleanBarcodeInput, withoutEanZero } from "@/lib/barcode-input";
import { BOOK_COUNTRIES, BOOK_LANGUAGES } from "@/lib/book-origin";
import { GAME_REGIONS } from "@/lib/game-copy";
import { sortedUnique } from "@/lib/number-runs";
import { nameListSchema } from "@/lib/name-list-schema";
import { MAX_PLATFORM_LENGTH, canonicalPlatform } from "@/lib/platforms";
import { parsePublicationDate } from "@/lib/publication-date";
import { isVerseDbImage } from "@/lib/versedb-image";
import { MAX_VOLUME } from "@/lib/volumes";
import {
  MAX_COPIES,
  MAX_EDITION_LENGTH,
  MAX_PAGE_COUNT,
  MAX_PUBLISHER_LENGTH,
  MAX_VARIANT_LETTER_LENGTH,
  MAX_VARIANT_NAME_LENGTH,
} from "@/types/media";

// Separate from lib/copies.ts because browser code imports that file, and
// Zod would add about 32 KB to every vault and wishlist visit.

/** A format or platform as the API accepts it. A blank string means "not set". */
export const formatInputSchema = z
  .string()
  .max(MAX_PLATFORM_LENGTH, `Keep each format or platform under ${MAX_PLATFORM_LENGTH} characters`)
  .nullable()
  .transform((value) => (value?.trim() ? canonicalPlatform(value) : null));

const publicationDateSchema = z
  .string()
  .nullish()
  .transform((value, context) => {
    if (!value?.trim()) return null;
    const date = parsePublicationDate(value);
    if (!date) context.addIssue("Enter the publication date like Mar 5, 2009, or just the year.");
    return date;
  });

/** One copy as the API accepts it. Blank strings mean "not set". */
const copyInputSchema = z.object({
  format: formatInputSchema.optional().transform((value) => value ?? null),
  edition: z
    .string()
    .max(MAX_EDITION_LENGTH, `Keep each edition under ${MAX_EDITION_LENGTH} characters`)
    .nullable()
    .optional()
    .transform((value) => value?.trim() || null),
  seasons: z
    .array(z.number().int().min(1).max(500))
    .max(500)
    .optional()
    .transform((value) => sortedUnique(value ?? [])),
  completeSeries: z
    .boolean()
    .optional()
    .transform((value) => value ?? false),
  barcode: z
    .string()
    .max(40, "That number is too long for a barcode.")
    .nullable()
    .optional()
    .transform((value) => withoutEanZero(cleanBarcodeInput(value ?? "")) || null),
  volumes: z.array(z.number().int().min(0).max(MAX_VOLUME)).max(MAX_VOLUME + 1).optional(),
  publisher: z
    .string()
    .max(MAX_PUBLISHER_LENGTH, `Keep the publisher under ${MAX_PUBLISHER_LENGTH} characters`)
    .nullish()
    .transform((value) => value?.trim() || null),
  pageCount: z
    .number()
    .int()
    .min(1, "Enter at least 1 page.")
    .max(MAX_PAGE_COUNT, `Enter at most ${MAX_PAGE_COUNT} pages.`)
    .nullish()
    .transform((value) => value ?? null),
  publicationDate: publicationDateSchema,
  country: z.enum(BOOK_COUNTRIES, "Choose a country from the list.").nullish(),
  language: z.enum(BOOK_LANGUAGES, "Choose a language from the list.").nullish(),
  translators: nameListSchema("translator").optional(),
  variantName: z
    .string()
    .max(MAX_VARIANT_NAME_LENGTH, `Keep each variant name under ${MAX_VARIANT_NAME_LENGTH} characters`)
    .nullish()
    .transform((value) => value?.trim() || null),
  variantLetter: z
    .string()
    .max(MAX_VARIANT_LETTER_LENGTH, `Keep each variant under ${MAX_VARIANT_LETTER_LENGTH} characters`)
    .nullish()
    .transform((value) => value?.trim() || null),
  variantCoverUrl: z
    .string()
    .max(500, "That cover address is too long.")
    .refine(isVerseDbImage, "Choose a variant cover from the list.")
    .nullish()
    .transform((value) => value ?? null),
  completeness: z.enum(["LOOSE", "CIB", "NEW"]).nullish(),
  hasBox: z.boolean().optional(),
  hasManual: z.boolean().optional(),
  region: z.enum(GAME_REGIONS, "Choose a region from the list.").nullish(),
});

export const copiesInputSchema = z
  .array(copyInputSchema)
  .max(MAX_COPIES, `List at most ${MAX_COPIES} copies`);

import { z } from "zod";
import { sortedUnique } from "@/lib/number-runs";
import { MAX_PLATFORM_LENGTH, canonicalPlatform } from "@/lib/platforms";
import { MAX_VOLUME } from "@/lib/volumes";
import { MAX_COPIES, MAX_EDITION_LENGTH } from "@/types/media";

// Separate from lib/copies.ts because browser code imports that file, and
// Zod would add about 32 KB to every vault and wishlist visit.

/** One copy as the API accepts it. Blank strings mean "not set". */
const copyInputSchema = z.object({
  format: z
    .string()
    .max(MAX_PLATFORM_LENGTH, `Keep each format or platform under ${MAX_PLATFORM_LENGTH} characters`)
    .nullable()
    .optional()
    .transform((value) => (value?.trim() ? canonicalPlatform(value) : null)),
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
  volumes: z.array(z.number().int().min(0).max(MAX_VOLUME)).max(MAX_VOLUME + 1).optional(),
});

export const copiesInputSchema = z
  .array(copyInputSchema)
  .max(MAX_COPIES, `List at most ${MAX_COPIES} copies`);

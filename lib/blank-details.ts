import type { UnifiedSearchResult } from "@/types/media";

/** What a provider often leaves empty and another may have. */
export type FillableDetails = Pick<UnifiedSearchResult, "releaseDate" | "coverUrl" | "overview" | "genres" | "creator">;

const FILLABLE = ["releaseDate", "coverUrl", "overview", "genres", "creator"] as const;

const isBlank = (value: FillableDetails[keyof FillableDetails]) => !value || value.length === 0;

export function hasBlanks(details: FillableDetails, fields: readonly (keyof FillableDetails)[] = FILLABLE): boolean {
  return fields.some((field) => isBlank(details[field]));
}

/** The values `other` has for the fields `details` leaves blank, and nothing else. */
export function fillBlanks(details: FillableDetails, other: FillableDetails): Partial<FillableDetails> {
  const filled = FILLABLE.filter((field) => isBlank(details[field]) && !isBlank(other[field]));
  return Object.fromEntries(filled.map((field) => [field, other[field]]));
}

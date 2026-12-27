import type { ComicInfo, PublicationDetails } from "@/types/media";

export type Publication = PublicationDetails & Partial<Pick<ComicInfo, "publisher">>;

const DATE_FIELDS = ["coverDate", "firstVolumeDate", "latestVolumeDate"] as const;

/** Providers send 0 for a number they don't know. */
export const positiveInteger = (value: number | null | undefined): number | null =>
  value && Number.isInteger(value) && value > 0 ? value : null;

/** A code Intl.DisplayNames can name, such as "en" or "pt-BR". */
export const languageCode = (code: string | null | undefined): string | null =>
  code && /^[a-z]{2,3}(?:-[a-z]{2})?$/i.test(code) ? code : null;

const isKnown = (value: Publication[keyof Publication]) =>
  value !== null && value !== undefined && !(Array.isArray(value) && value.length === 0);

const known = (publication: Publication): Publication =>
  Object.fromEntries(Object.entries(publication).filter(([, value]) => isKnown(value)));

/** `publication` with its blanks filled from `other`. */
export const fillPublication = (publication: Publication = {}, other: Publication = {}): Publication => ({
  ...known(other),
  ...known(publication),
});

/** The columns to store. Leaves out what the provider doesn't say, so a refresh keeps what's there. */
export function publicationData(publication: Publication = {}) {
  const { coverDate, firstVolumeDate, latestVolumeDate, ...plain } = known(publication);
  const dates = { coverDate, firstVolumeDate, latestVolumeDate };
  const stored = DATE_FIELDS.flatMap((field) => (dates[field] ? [[field, new Date(dates[field])] as const] : []));
  return { ...plain, ...(Object.fromEntries(stored) as Partial<Record<(typeof DATE_FIELDS)[number], Date>>) };
}

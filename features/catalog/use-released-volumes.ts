import { type TitleReference, useTitleDetails } from "@/features/catalog/use-title-details";

/** A manga's released volumes. `undefined` while looking, `null` when they aren't known. */
export function useReleasedVolumes(series: TitleReference): number[] | null | undefined {
  const details = useTitleDetails(series, series.mediaType === "MANGA");
  return details === undefined ? undefined : (details?.volumes ?? null);
}

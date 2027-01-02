import { useApiData } from "@/features/catalog/use-api-data";
import type { TitleCredits } from "@/types/media";

/** Loads an entry's cast and crew, which the lists leave out to stay light. */
export const useTitleCredits = (entryId: string) =>
  useApiData<{ credits: TitleCredits }>(`/api/catalog/${entryId}/credits`);

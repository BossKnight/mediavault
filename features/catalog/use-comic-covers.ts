import { type TitleReference, useTitleDetails } from "@/features/catalog/use-title-details";
import type { ComicVariant } from "@/types/media";

/** A cover to choose from. The standard one has no name. */
export type ComicCover = Pick<ComicVariant, "coverUrl"> & { name: string | null };

/** The standard cover of a comic, then its variants. Empty while looking, and when there's nothing to choose from. */
export function useComicCovers(comic: TitleReference): ComicCover[] {
  const details = useTitleDetails(comic, comic.mediaType === "COMIC" && comic.source === "VERSEDB");
  if (!details?.variants?.length) return [];
  return [{ name: null, coverUrl: details.coverUrl }, ...details.variants];
}

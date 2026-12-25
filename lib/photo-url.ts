import type { CatalogPhoto } from "@/types/media";

const PHOTO_PATH = "/api/images/";

/** Whether a cover is one of the user's own photos, rather than a link they pasted. */
export function isPhotoUrl(url: string): boolean {
  return url.startsWith(PHOTO_PATH);
}

export function toCatalogPhoto({ id }: { id: string }): CatalogPhoto {
  return { id, url: `${PHOTO_PATH}${id}` };
}

/** The chosen cover, or null (the original cover) when it's a photo the entry doesn't have. */
export function availableCover(coverUrl: string | null, images: { id: string }[]): string | null {
  if (!coverUrl || !isPhotoUrl(coverUrl)) return coverUrl;
  return images.some((image) => toCatalogPhoto(image).url === coverUrl) ? coverUrl : null;
}

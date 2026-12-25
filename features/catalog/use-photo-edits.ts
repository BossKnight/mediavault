import { useEffect, useRef, useState } from "react";
import { uploadPhoto } from "@/features/catalog/entry-requests";
import type { CatalogPhoto } from "@/types/media";

export interface EditedPhoto extends CatalogPhoto {
  // Set until the photo is uploaded, which waits for the form to be saved.
  file?: Blob;
}

export type PhotoEdits = ReturnType<typeof usePhotoEdits>;

/** An entry's photos while its form is open. Nothing is stored or deleted before saving. */
export function usePhotoEdits(saved: CatalogPhoto[]) {
  const [photos, setPhotos] = useState<EditedPhoto[]>(saved);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const previewUrls = useRef<string[]>([]);

  useEffect(() => {
    const urls = previewUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  /** Adds a cropped photo and returns the address to preview it at. */
  function add(file: Blob): string {
    const url = URL.createObjectURL(file);
    previewUrls.current.push(url);
    setPhotos((current) => [...current, { id: url, url, file }]);
    return url;
  }

  function remove(photo: EditedPhoto) {
    setPhotos((current) => current.filter(({ id }) => id !== photo.id));
    if (!photo.file) setRemovedIds((current) => [...current, photo.id]);
  }

  /**
   * Uploads the new photos in turn and returns an error message if one fails.
   * Those already uploaded are kept, so trying again doesn't send them twice.
   */
  async function upload(
    entryId: string,
    onUploaded: (previewUrl: string, url: string) => void,
  ): Promise<string | null> {
    for (const { id, url, file } of photos) {
      if (!file) continue;
      const result = await uploadPhoto(entryId, file);
      if (result.error !== undefined) return result.error;
      setPhotos((current) => current.map((photo) => (photo.id === id ? result.photo : photo)));
      onUploaded(url, result.photo.url);
    }
    return null;
  }

  const changed = removedIds.length > 0 || photos.some((photo) => photo.file);

  return { photos, removedIds, changed, add, remove, upload };
}

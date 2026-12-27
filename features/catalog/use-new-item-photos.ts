import { useState } from "react";
import { saveEntry } from "@/features/catalog/entry-requests";
import { usePhotoEdits } from "@/features/catalog/use-photo-edits";
import type { CatalogEntry } from "@/types/media";

const isPreview = (url: string) => url.startsWith("blob:");

/** The user's photos of an item that isn't saved yet. They're uploaded once it has an entry. */
export function useNewItemPhotos() {
  const edits = usePhotoEdits([]);
  const [coverUrl, setCoverUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  /** Uploads the photos to the new entry and returns it with its cover. A failure leaves the entry without them. */
  async function attachTo(entry: CatalogEntry): Promise<CatalogEntry> {
    if (edits.photos.length === 0) return entry;
    let cover = coverUrl;
    const uploadError = await edits.upload(entry.id, (previewUrl, url) => {
      if (cover === previewUrl) cover = url;
    });
    // A cover still at its preview address wasn't uploaded, and that address only works on this page.
    const saved = await saveEntry(entry.id, { coverUrlOverride: cover && !isPreview(cover) ? cover : null });
    setError(uploadError ?? saved.error ?? null);
    return saved.error === undefined ? saved.entry : entry;
  }

  function clear() {
    edits.photos.forEach(edits.remove);
    setCoverUrl("");
    setError(null);
  }

  return { edits, coverUrl, setCoverUrl, error, attachTo, clear };
}

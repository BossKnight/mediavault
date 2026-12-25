import { del, get, put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";

// Vercel Blob's free plan holds 1 GB and locks the store for 30 days past that.
const MAX_STORED_BYTES = 900_000_000;

export function isPhotoStorageConfigured(): boolean {
  return Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
}

export async function hasRoomForPhoto(sizeBytes: number): Promise<boolean> {
  const { _sum } = await prisma.entryImage.aggregate({ _sum: { sizeBytes: true } });
  return (_sum.sizeBytes ?? 0) + sizeBytes <= MAX_STORED_BYTES;
}

/** Stores a JPEG privately and records it on the entry. */
export async function storePhoto(progressId: string, jpeg: Buffer) {
  const { pathname } = await put(`photos/${progressId}.jpg`, jpeg, {
    access: "private",
    addRandomSuffix: true,
    contentType: "image/jpeg",
  });
  try {
    return await prisma.entryImage.create({ data: { progressId, pathname, sizeBytes: jpeg.length } });
  } catch (error) {
    await deletePhotoFiles([{ pathname }]);
    throw error;
  }
}

/** The stored file, or null when it's gone. */
export async function openPhotoFile(pathname: string): Promise<ReadableStream | null> {
  const file = await get(pathname, { access: "private" });
  return file?.stream ?? null;
}

/**
 * Deletes files whose records are already gone. A failure only leaves an
 * unreachable file behind, so it's logged rather than failing the request.
 */
export async function deletePhotoFiles(images: { pathname: string }[]): Promise<void> {
  if (images.length === 0) return;
  try {
    await del(images.map((image) => image.pathname));
  } catch (error) {
    console.error("Couldn't delete photo files", error);
  }
}

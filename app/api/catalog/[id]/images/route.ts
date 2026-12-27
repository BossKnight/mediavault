import { NextResponse } from "next/server";
import { removeJpegMetadata } from "@/lib/jpeg";
import { loadOwnedEntry } from "@/lib/owned-entry";
import { hasRoomForPhoto, isPhotoStorageConfigured, storePhoto } from "@/lib/photo-storage";
import { toCatalogPhoto } from "@/lib/photo-url";
import { consumeRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { getCurrentUserId } from "@/lib/session";
import { MAX_PHOTOS } from "@/types/media";

// The app shrinks photos to well under this, and Vercel refuses bodies over 4.5 MB.
const MAX_UPLOAD_BYTES = 3_000_000;

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Adds one of the user's own photos, sent as a JPEG body, to an entry. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return refuse("Unauthorized", 401);

  const { id } = await params;
  const entry = await loadOwnedEntry(id, userId);
  if (!entry) return refuse("Not found", 404);
  if (!isPhotoStorageConfigured()) return refuse("Photo storage isn't set up yet.", 503);
  if (entry.images.length >= MAX_PHOTOS) return refuse(`An item can hold at most ${MAX_PHOTOS} photos.`, 400);

  // The header refuses a large photo before it's read. It can be missing, so the body is measured too.
  if (Number(request.headers.get("content-length")) > MAX_UPLOAD_BYTES) return refuse("This photo is too large.", 413);
  const body = Buffer.from(await request.arrayBuffer());
  if (body.length > MAX_UPLOAD_BYTES) return refuse("This photo is too large.", 413);
  const jpeg = removeJpegMetadata(body);
  if (!jpeg) return refuse("Photos must be JPEG images.", 400);

  if (!(await hasRoomForPhoto(jpeg.length))) {
    return refuse("Photo storage is almost full. Remove some photos to add more.", 507);
  }
  const { allowed } = await consumeRateLimit("photo-upload", RATE_LIMITS.photoUpload);
  if (!allowed) return refuse("This month's photo uploads are used up. Try again later.", 429);

  try {
    const image = await storePhoto(id, jpeg);
    return NextResponse.json({ photo: toCatalogPhoto(image) }, { status: 201 });
  } catch (error) {
    console.error("Couldn't store a photo", error);
    return refuse("Couldn't store the photo right now. Try again later.", 502);
  }
}

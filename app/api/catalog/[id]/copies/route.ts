import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/session";
import { catalogEntryInclude, toCatalogEntry } from "@/lib/catalog";
import { fillEntryPrintings } from "@/lib/book-printing";
import { cleanCopies, mergeVolumes, replaceCopiesData, type CopyFields } from "@/lib/copies";
import { placeScannedCopies } from "@/lib/scanned-copies";
import type { loadOwnedEntry } from "@/lib/owned-entry";
import { copiesInputSchema } from "@/lib/copies-schema";
import { MAX_COPIES } from "@/types/media";

const addCopiesSchema = z.object({
  copies: copiesInputSchema.min(1, "Add at least one copy"),
  // Saves a scan's barcode on the copy it matches, rather than adding a second.
  matchScans: z.boolean().optional(),
});

type StoredEntry = NonNullable<Awaited<ReturnType<typeof loadOwnedEntry>>>;

/** An entry's copies once `added` joins them, and the update that stores them. */
function withAddedCopies(entry: StoredEntry, added: CopyFields[], matchScans = false) {
  const { mediaType } = entry.mediaItem;
  const current = cleanCopies(toCatalogEntry(entry).copies, mediaType);
  if (mediaType === "MANGA") {
    const copies = mergeVolumes(current, added);
    return { copies, data: replaceCopiesData(copies) };
  }
  if (matchScans) {
    const copies = placeScannedCopies(current, added);
    return { copies, data: replaceCopiesData(copies) };
  }
  const copies = [...current, ...added];
  // Stored copies stay as they are. An entry with none stored yet has its
  // older fields saved as copies first, so adding one doesn't hide them.
  return { copies, data: entry.copies.length > 0 ? { copies: { create: added } } : replaceCopiesData(copies) };
}

/**
 * Adds copies to an entry the user already has: "Add another copy" when
 * adding a title that's already in the vault.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const entry = await prisma.userMediaProgress.findUnique({ where: { id }, include: catalogEntryInclude });
  if (!entry || entry.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (entry.ownership !== "OWNED") {
    return NextResponse.json(
      { error: "This title is on your wishlist. Move it to your vault to add copies." },
      { status: 400 },
    );
  }

  const parsed = addCopiesSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  }

  const added = cleanCopies(parsed.data.copies, entry.mediaItem.mediaType);
  if (added.length === 0) {
    return NextResponse.json({ error: "Choose a format, edition, season or volume for this copy first" }, { status: 400 });
  }
  const { copies, data } = withAddedCopies(entry, added, parsed.data.matchScans);
  if (copies.length > MAX_COPIES) {
    return NextResponse.json({ error: `An entry can hold at most ${MAX_COPIES} copies` }, { status: 400 });
  }

  const updated = await prisma.userMediaProgress.update({ where: { id }, data, include: catalogEntryInclude });
  return NextResponse.json({ entry: toCatalogEntry(await fillEntryPrintings(updated)) }, { status: 201 });
}

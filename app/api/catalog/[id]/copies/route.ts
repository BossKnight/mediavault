import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/session";
import { catalogEntryInclude, toCatalogEntry } from "@/lib/catalog";
import { fillEntryPrintings } from "@/lib/book-printing";
import { cleanCopies, mergeVolumes, replaceCopiesData, type CopyFields } from "@/lib/copies";
import { placeScannedCopies } from "@/lib/scanned-copies";
import { loadOwnedEntry, lockEntry } from "@/lib/owned-entry";
import { copiesInputSchema } from "@/lib/copies-schema";
import { MAX_COPIES } from "@/types/media";

const addCopiesSchema = z.object({
  copies: copiesInputSchema.min(1, "Add at least one copy"),
  // Saves a scan's barcode on the copy it matches, rather than adding a second.
  matchScans: z.boolean().optional(),
});

type AddCopiesInput = z.infer<typeof addCopiesSchema>;
type StoredEntry = NonNullable<Awaited<ReturnType<typeof loadOwnedEntry>>>;

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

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

/** Stores the copies, or says why it can't. The entry stays locked from reading its copies to rewriting them. */
async function saveCopies(tx: Prisma.TransactionClient, id: string, userId: string, input: AddCopiesInput) {
  await lockEntry(tx, id);
  const entry = await loadOwnedEntry(id, userId, tx);
  if (!entry) return refuse("Not found", 404);
  if (entry.ownership !== "OWNED") {
    return refuse("This title is on your wishlist. Move it to your vault to add copies.", 400);
  }

  const added = cleanCopies(input.copies, entry.mediaItem.mediaType);
  if (added.length === 0) return refuse("Choose a format, edition, season or volume for this copy first", 400);

  const { copies, data } = withAddedCopies(entry, added, input.matchScans);
  if (copies.length > MAX_COPIES) return refuse(`An entry can hold at most ${MAX_COPIES} copies`, 400);

  return { updated: await tx.userMediaProgress.update({ where: { id }, data, include: catalogEntryInclude }) };
}

/**
 * Adds copies to an entry the user already has: "Add another copy" when
 * adding a title that's already in the vault.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return refuse("Unauthorized", 401);

  const parsed = addCopiesSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return refuse(parsed.error.issues[0]?.message ?? "Invalid request", 400);

  const { id } = await params;
  const saved = await prisma.$transaction((tx) => saveCopies(tx, id, userId, parsed.data));
  if (saved instanceof NextResponse) return saved;
  return NextResponse.json({ entry: toCatalogEntry(await fillEntryPrintings(saved.updated)) }, { status: 201 });
}

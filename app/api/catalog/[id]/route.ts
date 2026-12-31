import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/session";
import { catalogEntryInclude, toCatalogEntry } from "@/lib/catalog";
import { haveCopiesChanged, loadOwnedEntry, lockEntry } from "@/lib/owned-entry";
import { fillEntryPrintings } from "@/lib/book-printing";
import { findInvalidBarcode } from "@/lib/copy-isbns";
import {
  bookCorrectionFields,
  comicCorrectionFields,
  detailCorrectionFields,
  movieCorrectionFields,
  showCorrectionFields,
} from "@/lib/detail-corrections-schema";
import { chooseBoxesData } from "@/lib/game-boxes/choices";
import { type CopyFields, cleanCopies, replaceCopiesData } from "@/lib/copies";
import { COVER_LINK_MESSAGE, coverLinkSchema } from "@/lib/cover-link";
import { deletePhotoFiles } from "@/lib/photo-storage";
import { availableCover, isPhotoUrl } from "@/lib/photo-url";
import { MAX_COPIES, MAX_PHOTOS, MAX_TITLE_LENGTH } from "@/types/media";
import { copiesInputSchema, formatInputSchema } from "@/lib/copies-schema";

// More platforms than one game comes out on.
const MAX_CHOSEN_BOXES = 40;

type StoredEntry = NonNullable<Awaited<ReturnType<typeof loadOwnedEntry>>>;

const updateCatalogSchema = z.object({
  ownership: z.enum(["OWNED", "WISHLIST"]).optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  reviewNotes: z.string().max(4000).nullable().optional(),
  // Replaces every copy.
  copies: copiesInputSchema.optional(),
  // The copies stored when the edit began, so it can't erase one added since on another device.
  startingCopyIds: z.array(z.string()).max(MAX_COPIES).optional(),
  // Wishlist only: the format to look for. Kept through a move to the vault and back.
  wantedFormat: formatInputSchema.optional(),
  // null clears the override and falls back to the shared MediaItem value;
  // the client is responsible for sending null rather than "" (see
  // features/catalog/use-entry-form.ts), so a URL can be validated here without also
  // having to special-case an empty string.
  titleOverride: z.string().max(MAX_TITLE_LENGTH).nullable().optional(),
  // A link, or the address of one of this entry's own photos.
  coverUrlOverride: z
    .string()
    .refine((cover) => isPhotoUrl(cover) || coverLinkSchema.safeParse(cover).success, COVER_LINK_MESSAGE)
    .nullable().optional(),
  // The user's own photos to delete.
  removedImageIds: z.array(z.string()).max(MAX_PHOTOS).optional(),
  // The boxes to show for a game, at most one for each platform.
  chosenBoxIds: z.array(z.string()).max(MAX_CHOSEN_BOXES).optional(),
  // null follows the automatic series; "" takes the title out of it.
  seriesOverride: z.string().trim().max(200).nullable().optional(),
  // null follows the automatic one.
  bookKindOverride: z.enum(["FICTION", "NONFICTION"]).nullable().optional(),
  // null or blank follows the title and series.
  sortTitle: z.string().trim().max(MAX_TITLE_LENGTH).transform((text) => text || null).nullable().optional(),
  seriesPosition: z.number().int().min(1).max(999).nullable().optional(),
  // null follows the provider's plot.
  overviewOverride: detailCorrectionFields.overviewOverride,
});

const updateComicSchema = updateCatalogSchema.extend(comicCorrectionFields);
const updateSchemas = {
  MOVIE: updateCatalogSchema.extend(movieCorrectionFields),
  TV: updateCatalogSchema.extend(showCorrectionFields),
  GAME: updateCatalogSchema.extend(detailCorrectionFields),
  BOOK: updateCatalogSchema.extend(bookCorrectionFields),
  COMIC: updateComicSchema,
  MANGA: updateComicSchema,
};

/** The message for a book's ISBN, or another title's barcode, typed wrong. */
function barcodeError(copies: CopyFields[], { copies: stored, mediaItem: { mediaType } }: StoredEntry): string | null {
  // A manga copy holds many volumes, so it has no barcode to type.
  if (mediaType === "MANGA") return null;
  if (!findInvalidBarcode(copies, stored, mediaType)) return null;
  if (mediaType === "COMIC") {
    return "Enter the comic's ISBN, or its whole barcode with the small digits beside it.";
  }
  const number = mediaType === "BOOK" ? "ISBN" : "barcode";
  return `That ${number} isn't valid. Check the number and try again.`;
}

/** Stores the changes, or returns null when the copies are no longer the ones the edit started with. */
function updateEntry(id: string, data: Prisma.UserMediaProgressUpdateInput, startingCopyIds?: string[]) {
  return prisma.$transaction(async (tx) => {
    await lockEntry(tx, id);
    if (startingCopyIds && (await haveCopiesChanged(tx, id, startingCopyIds))) return null;
    return tx.userMediaProgress.update({ where: { id }, data, include: catalogEntryInclude });
  });
}

type EntryChanges = z.infer<(typeof updateSchemas)[keyof typeof updateSchemas]>;

/** Turns checked changes into what to store, or a message when a barcode or box in them can't be used. */
async function prepareChanges(existing: StoredEntry, changes: EntryChanges) {
  const {
    copies,
    startingCopyIds,
    chosenBoxIds = [],
    removedImageIds = [],
    coverUrlOverride = existing.coverUrlOverride,
    ...data
  } = changes;
  const invalidBarcode = copies && barcodeError(copies, existing);
  if (invalidBarcode) return { error: invalidBarcode };
  const boxesData = await chooseBoxesData(existing.id, chosenBoxIds);
  if (!boxesData) return { error: "One of those boxes is no longer available. Choose again." };

  const removedImages = existing.images.filter((image) => removedImageIds.includes(image.id));
  const keptImages = existing.images.filter((image) => !removedImageIds.includes(image.id));
  // Removing the photo that's the cover brings the original cover back.
  const cover = availableCover(coverUrlOverride, keptImages);
  const update: Prisma.UserMediaProgressUpdateInput = {
    ...data,
    ...(copies && replaceCopiesData(cleanCopies(copies, existing.mediaItem.mediaType))),
    ...boxesData,
    ...(cover !== existing.coverUrlOverride && { coverUrlOverride: cover }),
    ...(removedImages.length > 0 && {
      images: { deleteMany: { id: { in: removedImages.map((image) => image.id) } } },
    }),
  };
  return { update, removedImages, startingCopyIds: copies && startingCopyIds };
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const existing = await loadOwnedEntry(id, userId);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateSchemas[existing.mediaItem.mediaType].safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 },
    );
  }

  const changes = await prepareChanges(existing, parsed.data);
  if (changes.error !== undefined) return NextResponse.json({ error: changes.error }, { status: 400 });

  const updated = await updateEntry(id, changes.update, changes.startingCopyIds);
  if (!updated) {
    return NextResponse.json(
      { error: "This item's copies changed on another device or tab. Reload the page, then make your changes again." },
      { status: 409 },
    );
  }
  await deletePhotoFiles(changes.removedImages);

  return NextResponse.json({ entry: toCatalogEntry(parsed.data.copies ? await fillEntryPrintings(updated) : updated) });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const existing = await loadOwnedEntry(id, userId);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (existing.mediaItem.source === "MANUAL") {
    // Nobody else can have an item added by hand, so its title goes too, and takes the entry with it.
    await prisma.mediaItem.delete({ where: { id: existing.mediaItemId } });
  } else {
    await prisma.userMediaProgress.delete({ where: { id } });
  }
  await deletePhotoFiles(existing.images);
  return NextResponse.json({ success: true });
}

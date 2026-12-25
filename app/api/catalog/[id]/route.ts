import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/session";
import { catalogEntryInclude, toCatalogEntry } from "@/lib/catalog";
import { loadOwnedEntry } from "@/lib/owned-entry";
import { cleanCopies, replaceCopiesData } from "@/lib/copies";
import { copiesInputSchema } from "@/lib/copies-schema";

const updateCatalogSchema = z.object({
  status: z
    .enum(["PLAN_TO_WATCH", "IN_PROGRESS", "COMPLETED", "ON_HOLD", "DROPPED"])
    .optional(),
  ownership: z.enum(["OWNED", "WISHLIST"]).optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  reviewNotes: z.string().max(4000).nullable().optional(),
  hoursPlayed: z.number().min(0).nullable().optional(),
  // Replaces every copy.
  copies: copiesInputSchema.optional(),
  // null clears the override and falls back to the shared MediaItem value;
  // the client is responsible for sending null rather than "" (see
  // features/catalog/use-entry-form.ts), so a URL can be validated here without also
  // having to special-case an empty string.
  titleOverride: z.string().max(200).nullable().optional(),
  coverUrlOverride: z.string().url().nullable().optional(),
  // null follows the automatic series; "" takes the movie out of it.
  seriesOverride: z.string().trim().max(200).nullable().optional(),
  seriesPosition: z.number().int().min(1).max(999).nullable().optional(),
});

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
  const parsed = updateCatalogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 },
    );
  }

  const { copies, ...data } = parsed.data;

  // Stamp start/completion times the first time a status implies them, so
  // the user isn't required to set these manually.
  const timestamps: { startedAt?: Date; completedAt?: Date } = {};
  if (data.status === "IN_PROGRESS" && !existing.startedAt) {
    timestamps.startedAt = new Date();
  }
  if (data.status === "COMPLETED" && !existing.completedAt) {
    timestamps.completedAt = new Date();
  }

  const copiesData = copies ? replaceCopiesData(cleanCopies(copies, existing.mediaItem.mediaType)) : {};

  const updated = await prisma.userMediaProgress.update({
    where: { id },
    data: { ...data, ...copiesData, ...timestamps },
    include: catalogEntryInclude,
  });

  return NextResponse.json({ entry: toCatalogEntry(updated) });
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

  await prisma.userMediaProgress.delete({ where: { id } });
  return NextResponse.json({ success: true });
}

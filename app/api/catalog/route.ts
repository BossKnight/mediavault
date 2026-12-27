import { NextResponse } from "next/server";
import { type MediaItem, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/session";
import { catalogEntryInclude, toCatalogEntry } from "@/lib/catalog";
import { fillEntryPrintings } from "@/lib/book-printing";
import { cleanCopies } from "@/lib/copies";
import { copiesInputSchema, formatInputSchema } from "@/lib/copies-schema";
import { readListParams } from "@/app/api/catalog/list-params";
import { fetchCatalogPage } from "@/lib/catalog-query";
import { readLimitParam } from "@/lib/catalog-params";
import { lookupMediaDetails } from "@/lib/external-apis";
import { manualItemDetails, manualItemSchema } from "@/lib/manual-item";
import {
  isMetadataStale,
  storeMediaItem,
  PROVIDER_NAMES,
  refreshMediaItem,
} from "@/lib/media-metadata";
import { isAlreadySaved, requestIdSchema, withRequestIds } from "@/lib/save-request";
import { MEDIA_TYPES, type UnifiedSearchResult } from "@/types/media";

const createCatalogSchema = z.object({
  source: z.enum(["TMDB", "RAWG", "IGDB", "OPENLIBRARY", "VERSEDB", "MANUAL"]),
  externalId: z.string().min(1),
  mediaType: z.enum(MEDIA_TYPES),
  title: z.string().min(1),
  // Stored as sent only when the provider can't be asked, so a date nobody can read has to stop here.
  releaseDate: z
    .string()
    .refine((date) => !date || !Number.isNaN(Date.parse(date)), "That release date isn't valid. Search for the title again.")
    .nullable()
    .optional(),
  coverUrl: z.string().url().nullable().optional(),
  overview: z.string().nullable().optional(),
  genres: z.array(z.string()).optional(),
  creator: z.string().nullable().optional(),
  isbn: z.string().max(20).nullable().optional(),
  ownership: z.enum(["OWNED", "WISHLIST"]).optional(),
  // The copies owned (vault only).
  copies: copiesInputSchema.optional(),
  // The format to look for (wishlist only).
  wantedFormat: formatInputSchema.optional(),
  requestId: requestIdSchema.optional(),
});

/**
 * Lists one page of the current user's catalog, with optional ownership /
 * mediaType / format / author / series / genre / date / q filters and a choice of sort, from Z to A with `dir=desc`, all applied in
 * the database (see lib/catalog-query.ts). Pass the previous response's
 * `nextCursor` back as `cursor` to fetch the next page; a null
 * `nextCursor` means there isn't one. `limit` returns more than one page.
 */
export async function GET(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const cursor = searchParams.get("cursor") ?? undefined;
  const limit = readLimitParam(searchParams.get("limit"));

  const page = await fetchCatalogPage(userId, readListParams(searchParams), cursor, limit);
  return NextResponse.json(page);
}

/**
 * Saves a search result into the catalog: creates the shared MediaItem row
 * from the provider's data if it's new (refreshing it if it's stale), then
 * creates the user's personal progress row linking to it. An item added by
 * hand has no provider, so its row is built from what the user typed.
 */
export async function POST(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createCatalogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 },
    );
  }

  const data = parsed.data;
  if (data.source === "MANUAL") {
    const manual = manualItemSchema.safeParse(data);
    if (!manual.success) {
      return NextResponse.json({ error: manual.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }
    // Saving again after a lost response finds the item it already stored.
    return createEntry(userId, data, await storeMediaItem(manualItemDetails(userId, data.mediaType, manual.data)));
  }

  const where = {
    source_mediaType_externalId: {
      source: data.source,
      mediaType: data.mediaType,
      externalId: data.externalId,
    },
  };
  let mediaItem = await prisma.mediaItem.findUnique({ where });

  if (!mediaItem) {
    // MediaItem is shared by every user, so it's built from the provider's
    // own data, not the title, cover and so on the client sent.
    let metadata: UnifiedSearchResult = {
      source: data.source,
      externalId: data.externalId,
      mediaType: data.mediaType,
      title: data.title,
      releaseDate: data.releaseDate ?? null,
      coverUrl: data.coverUrl ?? null,
      overview: data.overview ?? null,
      genres: data.genres ?? [],
      creator: data.creator ?? null,
      isbn: data.isbn ?? null,
    };
    try {
      const fresh = await lookupMediaDetails(data);
      if (!fresh) {
        return NextResponse.json(
          { error: `${PROVIDER_NAMES[data.source]} doesn't have this title. Search for it again.` },
          { status: 400 },
        );
      }
      metadata = fresh;
    } catch (error) {
      // The provider is down or not configured. The submitted search result
      // is the best available, and it can only create a title here, never
      // change one; the title is refreshed from the provider later.
      console.warn(`Couldn't fetch ${data.source} ${data.externalId}; using the submitted details`, error);
    }
    mediaItem = await storeMediaItem(metadata);
  } else if (isMetadataStale(mediaItem)) {
    // Best effort: an outdated title is still worth adding as-is.
    mediaItem = (await refreshMediaItem(mediaItem).catch(() => null)) ?? mediaItem;
  }

  return createEntry(userId, data, mediaItem);
}

/** Puts a stored title on the user's list. When it's on one already, answers with that entry. */
async function createEntry(userId: string, data: z.infer<typeof createCatalogSchema>, mediaItem: MediaItem) {
  // A wishlist item has no copies yet: whatever was sent is ignored.
  const ownership = data.ownership ?? "OWNED";
  const copies = ownership === "OWNED" ? cleanCopies(data.copies ?? [], data.mediaType) : [];

  try {
    const progress = await prisma.userMediaProgress.create({
      data: {
        userId,
        mediaItemId: mediaItem.id,
        ownership,
        wantedFormat: ownership === "WISHLIST" ? data.wantedFormat : null,
        copies: { create: withRequestIds(copies, data.requestId) },
      },
      include: catalogEntryInclude,
    });
    return NextResponse.json({ entry: toCatalogEntry(await fillEntryPrintings(progress)) }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await prisma.userMediaProgress.findUnique({
        where: { userId_mediaItemId: { userId, mediaItemId: mediaItem.id } },
        include: catalogEntryInclude,
      });
      // The first try saved it but its answer was lost. "Already in your vault" would invite adding a second copy.
      if (existing && isAlreadySaved(existing.copies, data.requestId)) {
        return NextResponse.json({ entry: toCatalogEntry(await fillEntryPrintings(existing)) });
      }
      return NextResponse.json(
        {
          // Name the list the title is actually on, and say what opening it
          // is for there.
          error:
            existing?.ownership === "WISHLIST"
              ? "This title is already on your wishlist. Open it to move it to your vault."
              : "This title is already in your vault.",
          entry: existing ? toCatalogEntry(existing) : null,
        },
        { status: 409 },
      );
    }
    throw error;
  }
}

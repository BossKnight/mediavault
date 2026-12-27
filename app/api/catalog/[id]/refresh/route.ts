import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/session";
import { consumeRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { toCatalogEntry } from "@/lib/catalog";
import { fillEntryPrintings } from "@/lib/book-printing";
import { loadOwnedEntry } from "@/lib/owned-entry";
import { isShowOnTmdb, updateShowEpisodes } from "@/lib/show-episodes";
import { PROVIDER_NAMES, refreshMediaItem } from "@/lib/media-metadata";

/**
 * Re-fetches the title behind one of the user's vault or wishlist entries
 * from its provider (TMDB, RAWG, IGDB, Open Library or VerseDB) and returns the
 * entry with the updated details. Only users who have the title can refresh it.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const entry = await loadOwnedEntry(id, userId);
  if (!entry) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { source, externalId } = entry.mediaItem;
  if (source === "MANUAL") {
    return NextResponse.json(
      { error: "You added this item by hand, so it has no details to refresh." },
      { status: 400 },
    );
  }

  const rateLimit = await consumeRateLimit(`refresh:${userId}`, RATE_LIMITS.refresh);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "You've refreshed a lot of titles recently. Try again later." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
    );
  }

  const providerName = PROVIDER_NAMES[source];
  let mediaItem;
  try {
    mediaItem = await refreshMediaItem(entry.mediaItem);
  } catch (error) {
    console.warn(`Couldn't refresh ${source} ${externalId}`, error);
    return NextResponse.json(
      { error: `Couldn't reach ${providerName} right now. Try again later.` },
      { status: 502 },
    );
  }
  if (!mediaItem) {
    return NextResponse.json(
      { error: `${providerName} no longer lists this title, so its details were left as they are.` },
      { status: 404 },
    );
  }

  if (isShowOnTmdb(mediaItem)) {
    // The details are already refreshed, so the older episode list stays rather than failing them.
    await updateShowEpisodes(mediaItem).catch((error) => console.warn(`Couldn't refresh the episodes of ${externalId}`, error));
  }

  return NextResponse.json({ entry: toCatalogEntry(await fillEntryPrintings({ ...entry, mediaItem })) });
}

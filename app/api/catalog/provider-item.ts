import type { MediaItem } from "@prisma/client";
import { lookupMediaDetails } from "@/lib/external-apis";
import { isMetadataStale, refreshMediaItem, storeMediaItem } from "@/lib/media-metadata";
import { prisma } from "@/lib/prisma";
import type { UnifiedSearchResult } from "@/types/media";

type SubmittedTitle = Pick<UnifiedSearchResult, "externalId" | "mediaType" | "title"> &
  Partial<UnifiedSearchResult> & { source: Exclude<UnifiedSearchResult["source"], "MANUAL"> };

/** The shared row for a provider's title, stored or refreshed as needed. Null when the provider doesn't have it. */
export async function loadProviderItem(submitted: SubmittedTitle): Promise<MediaItem | null> {
  const { source, mediaType, externalId } = submitted;
  const stored = await prisma.mediaItem.findUnique({
    where: { source_mediaType_externalId: { source, mediaType, externalId } },
  });
  if (!stored) {
    const details = await fetchDetails(submitted);
    return details && storeMediaItem(details);
  }
  if (!isMetadataStale(stored)) return stored;
  // Best effort: an outdated title is still worth adding as-is.
  return (await refreshMediaItem(stored).catch(() => null)) ?? stored;
}

/**
 * MediaItem is shared by every user, so it's built from the provider's own
 * data, not the title, cover and so on the client sent.
 */
async function fetchDetails(submitted: SubmittedTitle): Promise<UnifiedSearchResult | null> {
  const { source, externalId, mediaType, title } = submitted;
  try {
    return await lookupMediaDetails(submitted);
  } catch (error) {
    // The provider is down or not configured. The submitted search result
    // is the best available, and it can only create a title here, never
    // change one; the title is refreshed from the provider later.
    console.warn(`Couldn't fetch ${source} ${externalId}; using the submitted details`, error);
    return {
      source,
      externalId,
      mediaType,
      title,
      releaseDate: submitted.releaseDate ?? null,
      coverUrl: submitted.coverUrl ?? null,
      overview: submitted.overview ?? null,
      genres: submitted.genres ?? [],
      creator: submitted.creator ?? null,
      isbn: submitted.isbn ?? null,
    };
  }
}

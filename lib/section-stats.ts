import { prisma } from "@/lib/prisma";
import { loadSectionFilters } from "@/lib/section-filters";
import type { ListSection } from "@/lib/section-tags";
import { MEDIA_TYPES, type CatalogStats, type MediaType, type OwnershipStatus, type SectionFilter } from "@/types/media";

export interface SectionStats {
  count: number;
  filters: SectionFilter[];
}

/** How many titles one section holds, in all and under each filter option. */
export async function fetchSectionStats(userId: string, section: ListSection): Promise<SectionStats> {
  const { ownership, mediaType } = section;
  const [count, filters] = await Promise.all([
    prisma.userMediaProgress.count({ where: { userId, ownership, mediaItem: { mediaType } } }),
    loadSectionFilters(userId, section),
  ]);
  return { count, filters };
}

/** Gathers every section's counts, from wherever `loadSection` gets them. */
export async function toCatalogStats(
  loadSection: (mediaType: MediaType) => Promise<SectionStats>,
): Promise<CatalogStats> {
  const sections = await Promise.all(
    MEDIA_TYPES.map(async (mediaType) => [mediaType, await loadSection(mediaType)] as const),
  );
  return {
    byMediaType: Object.fromEntries(
      sections.map(([mediaType, { count }]) => [mediaType, count]),
    ) as CatalogStats["byMediaType"],
    filters: Object.fromEntries(
      sections.map(([mediaType, { filters }]) => [mediaType, filters]),
    ) as CatalogStats["filters"],
  };
}

/**
 * How many titles each section and filter option holds, independent of pagination,
 * search, sort and the filters chosen, so the counts are always the true totals and switching sections
 * needs no new request. This counts from scratch; pages use `loadCatalogStats` (lib/catalog-stats.ts).
 */
export const fetchCatalogStats = (userId: string, ownership: OwnershipStatus): Promise<CatalogStats> =>
  toCatalogStats((mediaType) => fetchSectionStats(userId, { ownership, mediaType }));

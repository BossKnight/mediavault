import { copiesSummary, legacyCopies } from "@/lib/copies";
import { prisma } from "@/lib/prisma";
import { PHYSICAL_FORMATS, type MediaType, type PlatformCount } from "@/types/media";

export interface EntryPlatforms {
  id: string;
  platforms: string[];
}

/**
 * Every owned entry's platforms in one section, read the way the list shows
 * them. Older entries keep theirs in other fields and other spellings
 * ("PlayStation 2" for "PS2"), which a database filter would miss.
 */
export async function loadEntryPlatforms(userId: string, mediaType: MediaType): Promise<EntryPlatforms[]> {
  const rows = await prisma.userMediaProgress.findMany({
    where: { userId, ownership: "OWNED", mediaItem: { mediaType } },
    select: {
      id: true,
      platforms: true,
      platform: true,
      ownedSeasons: true,
      completeSeries: true,
      copies: { select: { format: true, edition: true, seasons: true, completeSeries: true } },
    },
  });
  return rows.map((row) => {
    const copies = row.copies.length > 0 ? row.copies : legacyCopies(row, mediaType).copies;
    return { id: row.id, platforms: copiesSummary(copies).platforms };
  });
}

/** Whether an entry has a copy on `platform`, ignoring case, since custom names are typed by hand. */
export function isOnPlatform({ platforms }: Pick<EntryPlatforms, "platforms">, platform: string): boolean {
  return platforms.some((name) => name.toLowerCase() === platform.toLowerCase());
}

/**
 * How many entries each platform has; one with copies on two platforms counts
 * for both. Movies and TV shows always list the usual formats, oldest first.
 * Other names follow from A to Z.
 */
export function countPlatforms(entries: EntryPlatforms[], mediaType: MediaType): PlatformCount[] {
  const usual = mediaType === "GAME" ? [] : PHYSICAL_FORMATS.map((platform) => ({ platform, count: 0 }));
  const counts = new Map<string, PlatformCount>(usual.map((entry) => [entry.platform.toLowerCase(), entry]));
  for (const platform of entries.flatMap(({ platforms }) => platforms)) {
    const key = platform.toLowerCase();
    const current = counts.get(key) ?? { platform, count: 0 };
    counts.set(key, { ...current, count: current.count + 1 });
  }
  const counted = [...counts.values()];
  const others = counted.slice(usual.length);
  others.sort((a, b) => a.platform.localeCompare(b.platform, "en", { numeric: true }));
  return [...counted.slice(0, usual.length), ...others];
}

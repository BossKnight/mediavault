import { shapeOf } from "@/lib/game-boxes/shown-boxes";
import { prisma } from "@/lib/prisma";
import type { BoxChoices, CatalogEntry } from "@/types/media";

/** Every box found for a game, by platform, best first. */
export async function loadBoxChoices({ id, boxes = [] }: CatalogEntry, platforms: string[]): Promise<BoxChoices[]> {
  const stored = await prisma.gameBox.findMany({ where: { progressId: id }, orderBy: { position: "asc" } });
  const shownUrls = new Map(boxes.map(({ platform, url }) => [platform, url]));
  return platforms
    .map((platform) => ({
      platform,
      boxes: stored
        .filter((box) => box.platform.toLowerCase() === platform.toLowerCase())
        .map((box) => ({
          id: box.id,
          platform,
          url: box.url,
          shape: shapeOf(box),
          region: box.region || null,
          isShown: box.url === shownUrls.get(platform),
        })),
    }))
    .filter((group) => group.boxes.length > 0);
}

/**
 * Prisma update data that makes these boxes the ones to show, each on its own
 * platform. Null when one isn't this entry's, or two are for one platform.
 */
export async function chooseBoxesData(progressId: string, boxIds: string[]) {
  if (boxIds.length === 0) return {};
  const chosen = await prisma.gameBox.findMany({ where: { id: { in: boxIds }, progressId } });
  const platforms = [...new Set(chosen.map(({ platform }) => platform))];
  if (platforms.length !== boxIds.length) return null;
  return {
    boxes: {
      updateMany: [
        { where: { platform: { in: platforms } }, data: { isChosen: false } },
        { where: { id: { in: boxIds } }, data: { isChosen: true } },
      ],
    },
  };
}

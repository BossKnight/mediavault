import type { GameBox } from "@/types/media";

interface StoredBox {
  platform: string;
  url: string;
  width: number | null;
  height: number | null;
  isChosen: boolean;
}

/** A box's width over its height, or null until it has been measured. */
export const shapeOf = ({ width, height }: Pick<StoredBox, "width" | "height">): number | null =>
  width && height ? width / height : null;

/** One box for each platform that has any, in the platforms' order: the user's choice, or else the automatic one. */
export function shownBoxes(stored: StoredBox[], platforms: string[]): GameBox[] {
  return platforms.flatMap((platform) => {
    const boxes = stored.filter((box) => box.platform.toLowerCase() === platform.toLowerCase());
    const box = boxes.find(({ isChosen }) => isChosen) ?? boxes[0];
    if (!box) return [];
    return { platform, url: box.url, shape: shapeOf(box) };
  });
}

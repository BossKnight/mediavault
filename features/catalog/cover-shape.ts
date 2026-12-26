import { platformBoxShape } from "@/lib/game-boxes/platforms";
import { getDisplayBox, type CatalogEntry, type MediaType } from "@/types/media";

// The width over the height of a cover with no known shape of its own.
const COVER_SHAPE = 2 / 3;
const GAME_COVER_SHAPE = 3 / 4;

const usualShape = (mediaType: MediaType) => (mediaType === "GAME" ? GAME_COVER_SHAPE : COVER_SHAPE);

/** A cover's width over its height: a game's real box, or else the same for every title of its type. */
export function coverShape(entry: CatalogEntry): number {
  const box = getDisplayBox(entry);
  return box?.shape ?? (box && platformBoxShape(box.platform)) ?? usualShape(entry.mediaItem.mediaType);
}

/**
 * The one shape a section's thumbnails share. Null for games on several
 * platforms, or on one whose boxes vary: those keep their own shapes, at one height.
 */
export function thumbnailShape(mediaType: MediaType, platform: string | null): number | null {
  if (mediaType !== "GAME") return usualShape(mediaType);
  return platform ? platformBoxShape(platform) : null;
}

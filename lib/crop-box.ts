/** The part of a picture to keep, as fractions of its width and height. */
export interface CropBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right";

export const CORNERS: Corner[] = ["top-left", "top-right", "bottom-left", "bottom-right"];

// Small enough for any cover, large enough to keep the corners apart.
const MIN_SIZE = 0.2;
const STARTING_FILL = 0.9;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** A centered box of the given shape (width over height), covering most of the picture. */
export function startingBox(pictureWidth: number, pictureHeight: number, shape: number): CropBox {
  // The box is in fractions of each side, so its shape depends on the picture's too.
  const relativeShape = (shape * pictureHeight) / pictureWidth;
  const width = clamp(STARTING_FILL * Math.min(1, relativeShape), MIN_SIZE, 1);
  const height = clamp(STARTING_FILL * Math.min(1, 1 / relativeShape), MIN_SIZE, 1);
  return { left: (1 - width) / 2, right: (1 + width) / 2, top: (1 - height) / 2, bottom: (1 + height) / 2 };
}

/** Moves the box, stopping at the picture's edges. */
export function moveBox(box: CropBox, deltaX: number, deltaY: number): CropBox {
  const x = clamp(deltaX, -box.left, 1 - box.right);
  const y = clamp(deltaY, -box.top, 1 - box.bottom);
  return { left: box.left + x, right: box.right + x, top: box.top + y, bottom: box.bottom + y };
}

/** Drags one corner, leaving the opposite one in place. */
export function moveCorner(box: CropBox, corner: Corner, deltaX: number, deltaY: number): CropBox {
  const vertical = corner.startsWith("top")
    ? { top: clamp(box.top + deltaY, 0, box.bottom - MIN_SIZE) }
    : { bottom: clamp(box.bottom + deltaY, box.top + MIN_SIZE, 1) };
  const horizontal = corner.endsWith("left")
    ? { left: clamp(box.left + deltaX, 0, box.right - MIN_SIZE) }
    : { right: clamp(box.right + deltaX, box.left + MIN_SIZE, 1) };
  return { ...box, ...vertical, ...horizontal };
}

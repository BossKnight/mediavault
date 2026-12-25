import type { CropBox } from "@/lib/crop-box";

// Phone photos are far larger than a screen needs and slow to redraw.
const MAX_WORKING_SIDE = 3000;
const MAX_SAVED_SIDE = 1600;
const TARGET_BYTES = 400_000;
const JPEG_QUALITIES = [0.88, 0.78, 0.65];

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't edit photos");
  context.imageSmoothingQuality = "high";
  return { canvas, context };
}

/** Opens a picture file the right way up. Throws when the browser can't read it. */
export async function openPicture(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_WORKING_SIDE / Math.max(bitmap.width, bitmap.height));
  const { canvas, context } = makeCanvas(bitmap.width * scale, bitmap.height * scale);
  // JPEG has no transparency, which would otherwise turn black.
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

/** Turns a picture a quarter clockwise. */
export function rotatePicture(picture: HTMLCanvasElement): HTMLCanvasElement {
  const { canvas, context } = makeCanvas(picture.height, picture.width);
  context.translate(canvas.width, 0);
  context.rotate(Math.PI / 2);
  context.drawImage(picture, 0, 0);
  return canvas;
}

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The photo couldn't be saved"))),
      "image/jpeg",
      quality,
    );
  });

/**
 * Cuts out the box and shrinks it for upload. Only the pixels are drawn, so
 * the file's location and camera details are left behind.
 */
export async function cropPicture(picture: HTMLCanvasElement, box: CropBox): Promise<Blob> {
  const width = (box.right - box.left) * picture.width;
  const height = (box.bottom - box.top) * picture.height;
  const scale = Math.min(1, MAX_SAVED_SIDE / Math.max(width, height));
  const { canvas, context } = makeCanvas(width * scale, height * scale);
  context.drawImage(
    picture,
    box.left * picture.width,
    box.top * picture.height,
    width,
    height,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  let jpeg = await toJpeg(canvas, JPEG_QUALITIES[0]!);
  for (const quality of JPEG_QUALITIES.slice(1)) {
    if (jpeg.size <= TARGET_BYTES) break;
    jpeg = await toJpeg(canvas, quality);
  }
  return jpeg;
}

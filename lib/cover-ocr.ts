import type { TextItem } from "tesseract-wasm";
import type { CapturedFrame } from "@/lib/camera-capture.types";
import {
  type CoverMediaCategory,
  type ExtractedCoverQuery,
  type OcrLineInput,
  extractCoverSearchCandidates,
} from "@/lib/cover-ocr-normalize";
import type { CropBox } from "@/lib/crop-box";
import { openTesseractClient } from "@/lib/tesseract-client";

export interface DisplayBox {
  width: number;
  height: number;
}

export interface PreprocessedCover {
  imageData: ImageData;
  previewDataUrl: string;
}

export interface CoverReader {
  read: (imageData: ImageData, category: CoverMediaCategory) => Promise<ExtractedCoverQuery>;
  close: () => Promise<void>;
}

interface SourceRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const MAX_TARGET_HEIGHT = 1024;
const PREVIEW_JPEG_QUALITY = 0.8;
const LOW_PERCENTILE = 0.02;
const HIGH_PERCENTILE = 0.98;
const CONTRAST_FACTOR = 1.25;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The largest centered part with the given shape, which is what CSS object-cover shows. */
function centeredPart({ x, y, width, height }: SourceRect, aspect: number): SourceRect {
  const partWidth = Math.min(width, height * aspect);
  const partHeight = Math.min(height, width / aspect);
  return {
    x: x + (width - partWidth) / 2,
    y: y + (height - partHeight) / 2,
    width: partWidth,
    height: partHeight,
  };
}

/** Finds what was framed on screen in the captured frame. */
function findFramedPart(frame: CapturedFrame, crop: CropBox, displayBox: DisplayBox): SourceRect {
  const wholeFrame = { x: 0, y: 0, width: frame.width, height: frame.height };
  // A full photo is often 4:3 while the video is 16:9 cut from its middle, so it's cut to the video's shape first.
  const inVideo = centeredPart(wholeFrame, frame.videoAspect);
  const onScreen = centeredPart(inVideo, displayBox.width / displayBox.height);
  return {
    x: onScreen.x + crop.left * onScreen.width,
    y: onScreen.y + crop.top * onScreen.height,
    width: (crop.right - crop.left) * onScreen.width,
    height: (crop.bottom - crop.top) * onScreen.height,
  };
}

function findPercentileBounds(histogram: Uint32Array, totalPixels: number): { low: number; high: number } {
  const levelReaching = (share: number) => {
    let cumulative = 0;
    return histogram.findIndex((count) => (cumulative += count) >= totalPixels * share);
  };
  return { low: levelReaching(LOW_PERCENTILE), high: levelReaching(HIGH_PERCENTILE) };
}

function applyGlareTolerantContrast({ data, width, height }: ImageData): void {
  const luminance = new Uint8Array(width * height);
  const histogram = new Uint32Array(256);
  luminance.forEach((_, pixel) => {
    const [red = 0, green = 0, blue = 0] = data.subarray(pixel * 4, pixel * 4 + 3);
    const level = Math.round(0.299 * red + 0.587 * green + 0.114 * blue);
    luminance[pixel] = level;
    histogram[level] = (histogram[level] ?? 0) + 1;
  });

  // Glare and deep shadow would otherwise set the range and leave the print faint.
  const { low, high } = findPercentileBounds(histogram, luminance.length);
  const range = Math.max(1, high - low);
  luminance.forEach((level, pixel) => {
    const stretched = clamp(((level - low) / range) * 255, 0, 255);
    const boosted = clamp(Math.round((stretched - 128) * CONTRAST_FACTOR + 128), 0, 255);
    data.fill(boosted, pixel * 4, pixel * 4 + 3);
    data[pixel * 4 + 3] = 255;
  });
}

/** Cuts out what was framed on screen and sharpens its contrast for text recognition. */
export function preprocessCoverFrame(
  frame: CapturedFrame,
  crop: CropBox,
  displayBox: DisplayBox,
): PreprocessedCover {
  const { x, y, width, height } = findFramedPart(frame, crop, displayBox);
  const scale = Math.min(1, MAX_TARGET_HEIGHT / height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("This browser can't prepare the cover photo");

  context.drawImage(frame.source, x, y, width, height, 0, 0, canvas.width, canvas.height);
  const previewDataUrl = canvas.toDataURL("image/jpeg", PREVIEW_JPEG_QUALITY);
  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
  applyGlareTolerantContrast(imageData);
  return { imageData, previewDataUrl };
}

const toLine = ({ text, rect }: TextItem, imageHeight: number): OcrLineInput => ({
  text: text.trim(),
  height: rect.bottom - rect.top,
  yCenter: (rect.top + rect.bottom) / 2 / imageHeight,
});

/** Loads text recognition to turn covers into searches. Close it when the camera stops. */
export async function openCoverReader(): Promise<CoverReader> {
  const client = await openTesseractClient();
  let lastRead: Promise<unknown> = Promise.resolve();
  let isClosed = false;

  async function recognize(imageData: ImageData, category: CoverMediaCategory) {
    await client.loadImage(imageData);
    const items = await client.getTextBoxes("line");
    const lines = items.map((item) => toLine(item, imageData.height)).filter(({ text }) => text);
    return extractCoverSearchCandidates(lines, category);
  }

  return {
    read: async (imageData, category) => {
      if (isClosed) throw new Error("The cover reader is closed");
      // The client holds one picture at a time, so a second read has to wait for the first.
      const result = lastRead.then(() => recognize(imageData, category));
      lastRead = result.catch(() => {});
      return result;
    },
    close: async () => {
      if (isClosed) return;
      isClosed = true;
      // Stopping the worker during a read would leave that read waiting forever.
      await lastRead;
      await client.destroy();
    },
  };
}

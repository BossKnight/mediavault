import { isShopBarcode } from "@/lib/book-barcode";
import { withoutEanZero } from "@/lib/barcode-input";

// Frames to look for an add-on in before giving up on the barcode having one.
const MAX_MISSES = 10;

// The library would fetch its reader from a CDN otherwise. It downloads it again
// whenever this changes, so it's one object for every frame.
const READER_SOURCE = {
  locateFile: () => new URL("zxing-wasm/reader/zxing_reader.wasm", import.meta.url).href,
};

async function loadReader() {
  const reader = await import("zxing-wasm/reader");
  reader.prepareZXingModule({ overrides: READER_SOURCE });
  return reader;
}

function captureFrame(video: HTMLVideoElement): ImageData | null {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext("2d");
  if (!context || canvas.width === 0) return null;
  context.drawImage(video, 0, 0);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

async function readWithAddOn(code: string, video: HTMLVideoElement): Promise<string | null> {
  const { readBarcodes } = await loadReader();
  const frame = captureFrame(video);
  if (!frame) return null;
  const found = await readBarcodes(frame, { formats: ["EANUPC"], eanAddOnSymbol: "Require" });
  const digits = found.map(({ text }) => withoutEanZero(text.replace(/\D/g, "")));
  return digits.find((text) => text.length === 17 && text.startsWith(withoutEanZero(code))) ?? null;
}

/**
 * Completes an older paperback's barcode with the 5 digits printed beside it,
 * which BarcodeDetector leaves out. Null while they haven't been read yet, and
 * the barcode alone once it seems to have none.
 */
export function createAddOnReader() {
  let misses = 0;
  return async (code: string, video: HTMLVideoElement): Promise<string | null> => {
    if (!isShopBarcode(code)) return code;
    const full = await readWithAddOn(code, video).catch((error: unknown) => {
      console.warn("Couldn't read a barcode's add-on", error);
      return null;
    });
    misses = full ? 0 : misses + 1;
    return full ?? (misses >= MAX_MISSES ? code : null);
  };
}

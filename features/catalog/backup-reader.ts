import { captureFrame, loadBarcodeReader } from "@/features/catalog/zxing-reader";
import { withoutEanZero } from "@/lib/barcode-input";

// Frames the browser's own reader gets, about 2 seconds, before the backup is worth its download.
const FRAMES_BEFORE_BACKUP = 20;
// Shorter codes carry too few digits to trust in a blurred frame.
const FULL_LENGTHS = [12, 13];

/** A second try at frames the browser's own reader finds nothing in. Null while there's no barcode it can read. */
export function createBackupReader() {
  let frames = 0;
  let isUnavailable = false;
  return async (video: HTMLVideoElement): Promise<string | null> => {
    frames += 1;
    if (isUnavailable || frames <= FRAMES_BEFORE_BACKUP) return null;
    try {
      const { readBarcodes } = await loadBarcodeReader();
      const frame = captureFrame(video);
      if (!frame) return null;
      const found = await readBarcodes(frame, { formats: ["EANUPC"], tryHarder: true });
      const codes = found.map(({ text }) => text.replace(/\D/g, ""));
      const code = codes.find((digits) => FULL_LENGTHS.includes(digits.length));
      return code ? withoutEanZero(code) : null;
    } catch (error) {
      console.warn("Couldn't use the backup barcode reader", error);
      isUnavailable = true;
      return null;
    }
  };
}

import { hideTallShapes } from "@/features/catalog/hide-tall-shapes";
import { findPrintedIsbn } from "@/lib/printed-isbn";

// Text recognition skips lines that aren't level, and a page held by hand rarely
// is, so frames are tilted by each of these degrees in turn until one can be read.
const TILTS = [0, 5, -5];
// Hiding a barcode's bars lets the ISBN above them be read, but can cost letters
// in a page's shadow, so each tilt is tried both ways.
const ATTEMPTS = TILTS.flatMap((tilt) => [
  { tilt, hidesBars: false },
  { tilt, hidesBars: true },
]);
// The preview's shape. The rest of the frame is out of sight.
const VISIBLE_RATIO = 16 / 9;
// A misread number can still pass its check digit, but rarely the same way twice.
const READS_TO_AGREE = 2;

export interface PrintedIsbnReader {
  read: (video: HTMLVideoElement) => Promise<string | null>;
  close: () => void;
}

async function download(url: URL): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Couldn't download ${url.pathname}: ${response.status}`);
  return response;
}

async function downloadEngine(): Promise<ArrayBuffer> {
  // The package doesn't export this file, so it's reached by its path.
  const engine = new URL("../../node_modules/tesseract-wasm/dist/tesseract-core.wasm", import.meta.url);
  return (await download(engine)).arrayBuffer();
}

async function downloadEnglish(): Promise<ArrayBuffer> {
  const url = new URL("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", import.meta.url);
  const file = await (await download(url)).arrayBuffer();
  // Some hosts mark a .gz file as compressed, and then the browser has already unpacked it.
  const [first, second] = new Uint8Array(file);
  const { body } = new Response(file);
  if (!body || first !== 0x1f || second !== 0x8b) return file;
  return new Response(body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

function captureVisible(video: HTMLVideoElement, tilt: number): ImageData | null {
  const { videoWidth, videoHeight } = video;
  if (videoWidth === 0) return null;
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(videoWidth, Math.round(videoHeight * VISIBLE_RATIO));
  canvas.height = Math.min(videoHeight, Math.round(videoWidth / VISIBLE_RATIO));
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((tilt * Math.PI) / 180);
  context.drawImage(video, -videoWidth / 2, -videoHeight / 2);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

/** Loads text recognition, about 4 MB the first time, to read the ISBN printed on a book or manga. */
export async function openPrintedIsbnReader(): Promise<PrintedIsbnReader> {
  const [{ OCRClient }, wasmBinary, english] = await Promise.all([
    import("tesseract-wasm"),
    downloadEngine(),
    downloadEnglish(),
  ]);
  const client = new OCRClient({ wasmBinary });
  await client.loadModel(english);

  let tries = 0;
  const timesRead = new Map<string, number>();
  return {
    read: async (video) => {
      const attempt = ATTEMPTS[tries % ATTEMPTS.length];
      const frame = attempt && captureVisible(video, attempt.tilt);
      if (!frame) return null;
      if (attempt.hidesBars) hideTallShapes(frame);
      await client.loadImage(frame);
      const isbn = findPrintedIsbn(await client.getText());
      if (!isbn) {
        // Only a failed read moves on, so what worked is used again for the read that has to agree.
        tries += 1;
        return null;
      }
      const times = (timesRead.get(isbn) ?? 0) + 1;
      timesRead.set(isbn, times);
      return times >= READS_TO_AGREE ? isbn : null;
    },
    close: () => void client.destroy(),
  };
}

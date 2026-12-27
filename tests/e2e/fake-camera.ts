import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import type { Page } from "@playwright/test";
import { prepareZXingModule, writeBarcode } from "zxing-wasm/writer";

/** The barcode held in front of the camera in every test. */
export const CAMERA_BARCODE = "5012345678900";

// Chrome only accepts a full path.
const VIDEO_PATH = path.resolve("test-results/camera.y4m");

/** Makes Chrome play the video as its camera, and allow the camera without asking. */
export const CAMERA_ARGS = [
  "--use-fake-device-for-media-stream",
  "--use-fake-ui-for-media-stream",
  `--use-file-for-fake-video-capture=${VIDEO_PATH}`,
];

// The size the app asks the camera for.
const WIDTH = 1280;
const HEIGHT = 720;
const BAR_WIDTH = 6;
const BAR_HEIGHT = 360;
const WHITE = 235;
const BLACK = 16;
const NO_COLOR = 128;

/** Draws the barcode's bars in the middle of a white frame. */
function drawFrame(bars: boolean[]): Buffer {
  const brightness = Buffer.alloc(WIDTH * HEIGHT, WHITE);
  const left = Math.floor((WIDTH - bars.length * BAR_WIDTH) / 2);
  const top = (HEIGHT - BAR_HEIGHT) / 2;
  for (let y = top; y < top + BAR_HEIGHT; y += 1) {
    bars.forEach((isBar, index) => {
      const start = y * WIDTH + left + index * BAR_WIDTH;
      if (isBar) brightness.fill(BLACK, start, start + BAR_WIDTH);
    });
  }
  // The format keeps color apart from brightness, at a quarter of the size for each of its two parts.
  return Buffer.concat([brightness, Buffer.alloc((WIDTH * HEIGHT) / 2, NO_COLOR)]);
}

/** Saves a one-frame video of the barcode, which Chrome repeats for as long as the camera is on. */
export async function writeCameraVideo() {
  // The library would download its writer from a CDN otherwise.
  const writerPath = createRequire(import.meta.url).resolve("zxing-wasm/writer/zxing_writer.wasm");
  const wasmBinary = new Uint8Array(await readFile(writerPath)).buffer;
  prepareZXingModule({ overrides: { wasmBinary } });

  const { symbol, error } = await writeBarcode(CAMERA_BARCODE, { format: "EAN13" });
  if (error) throw new Error(`Couldn't draw the camera's barcode: ${error}`);
  const bars = [...symbol.data.slice(0, symbol.width)].map((shade) => shade === 0);

  const header = `YUV4MPEG2 W${WIDTH} H${HEIGHT} F10:1 Ip A1:1 C420\nFRAME\n`;
  await mkdir(path.dirname(VIDEO_PATH), { recursive: true });
  await writeFile(VIDEO_PATH, Buffer.concat([Buffer.from(header), drawFrame(bars)]));
}

/**
 * Chrome on a computer may have no barcode reader of its own, and the app keeps the camera
 * off without one. This one finds nothing, so the app's backup reader has to read the frames.
 */
export async function giveBrowserABlindReader(page: Page) {
  await page.addInitScript(() => {
    window.BarcodeDetector = class {
      async detect() {
        return [];
      }
    };
  });
}

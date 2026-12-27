// The library would fetch its reader from a CDN otherwise. It downloads it again
// whenever this changes, so it's one object for every frame.
const READER_SOURCE = {
  locateFile: () => new URL("zxing-wasm/reader/zxing_reader.wasm", import.meta.url).href,
};

/** Loads zxing-wasm, about 0.4 MB the first time. */
export async function loadBarcodeReader() {
  const reader = await import("zxing-wasm/reader");
  reader.prepareZXingModule({ overrides: READER_SOURCE });
  return reader;
}

export function captureFrame(video: HTMLVideoElement): ImageData | null {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext("2d");
  if (!context || canvas.width === 0) return null;
  context.drawImage(video, 0, 0);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

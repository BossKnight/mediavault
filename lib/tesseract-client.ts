import type { OCRClient } from "tesseract-wasm";

async function download(url: URL): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Couldn't download ${url.pathname}: ${response.status}`);
  return response;
}

async function downloadEngine(): Promise<ArrayBuffer> {
  // The package doesn't export this file, so it's reached by its path.
  const engine = new URL("../node_modules/tesseract-wasm/dist/tesseract-core.wasm", import.meta.url);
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

/** Starts text recognition, about 4 MB to download the first time. Destroy the client when done with it. */
export async function openTesseractClient(): Promise<OCRClient> {
  const [tesseract, wasmBinary, english] = await Promise.all([
    import("tesseract-wasm"),
    downloadEngine(),
    downloadEnglish(),
  ]);
  const client = new tesseract.OCRClient({ wasmBinary });
  try {
    await client.loadModel(english);
    return client;
  } catch (error) {
    // The worker would otherwise keep running with nothing left to stop it.
    void client.destroy();
    throw error;
  }
}

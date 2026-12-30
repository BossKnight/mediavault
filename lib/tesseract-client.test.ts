import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openTesseractClient } from "@/lib/tesseract-client";

const { loadModel, destroy } = vi.hoisted(() => ({ loadModel: vi.fn(), destroy: vi.fn() }));
vi.mock("tesseract-wasm", () => ({
  OCRClient: class {
    loadModel = loadModel;
    destroy = destroy;
  },
}));

describe("openTesseractClient", () => {
  beforeEach(() => {
    loadModel.mockReset();
    destroy.mockReset();
    vi.stubGlobal("fetch", async () => new Response(new Uint8Array(gzipSync("language data"))));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("unpacks the language data before loading it", async () => {
    await openTesseractClient();

    const [model] = loadModel.mock.calls[0] ?? [];
    expect(new TextDecoder().decode(model)).toBe("language data");
    expect(destroy).not.toHaveBeenCalled();
  });

  it("stops the worker when the language data can't be loaded", async () => {
    loadModel.mockRejectedValue(new Error("bad data"));

    await expect(openTesseractClient()).rejects.toThrow("bad data");
    expect(destroy).toHaveBeenCalledOnce();
  });

  it("fails when a download fails", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));

    await expect(openTesseractClient()).rejects.toThrow("503");
  });
});

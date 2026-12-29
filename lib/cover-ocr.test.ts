// @vitest-environment jsdom
import { DecompressionStream } from "node:stream/web";
import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CapturedFrame } from "@/lib/camera-capture.types";
import { openCoverReader, preprocessCoverFrame } from "@/lib/cover-ocr";

const { loadModel, loadImage, getTextBoxes, destroy } = vi.hoisted(() => ({
  loadModel: vi.fn(),
  loadImage: vi.fn(),
  getTextBoxes: vi.fn(),
  destroy: vi.fn(),
}));
vi.mock("tesseract-wasm", () => ({
  OCRClient: class {
    loadModel = loadModel;
    loadImage = loadImage;
    getTextBoxes = getTextBoxes;
    destroy = destroy;
  },
}));

const picture = { data: new Uint8ClampedArray(4), width: 1, height: 1000 } as ImageData;
const line = (text: string, top: number, bottom: number) => ({ text, rect: { left: 0, right: 500, top, bottom } });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("preprocessCoverFrame", () => {
  const drawImage = vi.fn();
  const wholeScreen = { left: 0, top: 0, right: 1, bottom: 1 };
  const portraitPhoto: CapturedFrame = {
    source: {} as ImageBitmap,
    width: 3000,
    height: 4000,
    videoAspect: 9 / 16,
    cleanup: () => {},
  };

  function stubCanvas(pixels: number[]) {
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/jpeg;base64,");
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage,
      getImageData: () => ({ data: new Uint8ClampedArray(pixels), width: pixels.length / 4, height: 1 }),
    } as unknown as CanvasRenderingContext2D & ImageBitmapRenderingContext);
  }

  beforeEach(() => {
    drawImage.mockReset();
    stubCanvas([0, 0, 0, 255]);
  });

  it("cuts a full photo to what the video showed", () => {
    preprocessCoverFrame(portraitPhoto, wholeScreen, { width: 360, height: 640 });

    expect(drawImage).toHaveBeenCalledWith(portraitPhoto.source, 375, 0, 2250, 4000, 0, 0, 576, 1024);
  });

  it("cuts out the framed part of a wide preview", () => {
    const crop = { left: 0.25, top: 0, right: 0.75, bottom: 1 };

    preprocessCoverFrame(portraitPhoto, crop, { width: 450, height: 200 });

    expect(drawImage).toHaveBeenCalledWith(portraitPhoto.source, 937.5, 1500, 1125, 1000, 0, 0, 1125, 1000);
  });

  it("stretches faint print to full contrast in gray", () => {
    stubCanvas([100, 100, 100, 255, 140, 140, 140, 255]);

    const { imageData } = preprocessCoverFrame(portraitPhoto, wholeScreen, { width: 360, height: 640 });

    expect([...imageData.data]).toEqual([0, 0, 0, 255, 255, 255, 255, 255]);
  });

  it("fails when the browser has no canvas", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

    expect(() => preprocessCoverFrame(portraitPhoto, wholeScreen, { width: 1, height: 1 })).toThrow(
      "can't prepare the cover photo",
    );
  });
});

describe("openCoverReader", () => {
  beforeEach(() => {
    [loadModel, loadImage, getTextBoxes, destroy].forEach((mock) => mock.mockReset());
    vi.stubGlobal("DecompressionStream", DecompressionStream);
    vi.stubGlobal("fetch", async () => new Response(new Uint8Array(gzipSync("data"))));
  });

  it("searches for the largest text on the cover", async () => {
    getTextBoxes.mockResolvedValue([
      line("INTERSTELLAR\n", 370, 470),
      line(" ", 500, 800),
      line("PARAMOUNT HOME MEDIA", 890, 910),
    ]);
    const reader = await openCoverReader();

    const result = await reader.read(picture, "movie_tv");

    expect(result.primaryQuery).toBe("INTERSTELLAR");
  });

  it("gives an empty search when no text is found", async () => {
    getTextBoxes.mockResolvedValue([]);
    const reader = await openCoverReader();

    const result = await reader.read(picture, "book");

    expect(result.primaryQuery).toBe("");
  });

  it("finishes one read before starting the next, even when the first fails", async () => {
    const steps: string[] = [];
    loadImage.mockImplementation(async () => void steps.push("load"));
    getTextBoxes.mockImplementationOnce(async () => {
      steps.push("failed");
      throw new Error("unreadable");
    });
    getTextBoxes.mockImplementationOnce(async () => {
      steps.push("read");
      return [line("DUNE", 0, 100)];
    });
    const reader = await openCoverReader();

    const [first, second] = await Promise.allSettled([reader.read(picture, "book"), reader.read(picture, "book")]);

    expect(steps).toEqual(["load", "failed", "load", "read"]);
    expect(first.status).toBe("rejected");
    expect(second).toMatchObject({ status: "fulfilled", value: { primaryQuery: "DUNE" } });
  });

  it("lets a read finish before closing, then refuses more", async () => {
    getTextBoxes.mockImplementation(async () => {
      expect(destroy).not.toHaveBeenCalled();
      return [line("DUNE", 0, 100)];
    });
    const reader = await openCoverReader();

    const reading = reader.read(picture, "book");
    await reader.close();

    await expect(reading).resolves.toMatchObject({ primaryQuery: "DUNE" });
    expect(destroy).toHaveBeenCalledOnce();
    await expect(reader.read(picture, "book")).rejects.toThrow("closed");
  });

  it("stops the worker when the language data can't be loaded", async () => {
    loadModel.mockRejectedValue(new Error("bad data"));

    await expect(openCoverReader()).rejects.toThrow("bad data");
    expect(destroy).toHaveBeenCalledOnce();
  });
});

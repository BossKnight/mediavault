// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBackupReader } from "@/features/catalog/backup-reader";

const { readBarcodes } = vi.hoisted(() => ({ readBarcodes: vi.fn() }));
vi.mock("zxing-wasm/reader", () => ({ readBarcodes, prepareZXingModule: () => {} }));

const video = { videoWidth: 1280, videoHeight: 720 } as HTMLVideoElement;

async function readAfterWaiting() {
  const read = createBackupReader();
  for (let frame = 0; frame < 20; frame++) expect(await read(video)).toBeNull();
  expect(readBarcodes).not.toHaveBeenCalled();
  return read;
}

beforeEach(() => {
  readBarcodes.mockReset().mockResolvedValue([]);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: () => {},
    getImageData: () => ({}),
  } as unknown as CanvasRenderingContext2D & ImageBitmapRenderingContext);
});

describe("createBackupReader", () => {
  it.each([
    ["an ISBN", "9781718339309", "9781718339309"],
    ["a UPC with its extra zero", "0043396530218", "043396530218"],
  ])("reads %s once the browser's reader has had its chance", async (_case, text, code) => {
    const read = await readAfterWaiting();
    readBarcodes.mockResolvedValue([{ text }]);

    expect(await read(video)).toBe(code);
  });

  it("passes over short codes and frames without one", async () => {
    const read = await readAfterWaiting();

    expect(await read(video)).toBeNull();
    readBarcodes.mockResolvedValue([{ text: "96385074" }]);
    expect(await read(video)).toBeNull();
  });

  it("stops trying when it can't load", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const read = await readAfterWaiting();
    readBarcodes.mockRejectedValue(new Error("offline"));

    await read(video);
    await read(video);

    expect(readBarcodes).toHaveBeenCalledOnce();
  });
});

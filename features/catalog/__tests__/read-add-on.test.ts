// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAddOnReader } from "@/features/catalog/read-add-on";

const { readBarcodes } = vi.hoisted(() => ({ readBarcodes: vi.fn() }));
vi.mock("zxing-wasm/reader", () => ({ readBarcodes, prepareZXingModule: () => {} }));

const video = { videoWidth: 1280, videoHeight: 720 } as HTMLVideoElement;
const UPC = "0076783005990";

beforeEach(() => {
  readBarcodes.mockReset().mockResolvedValue([]);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: () => {},
    getImageData: () => ({}),
  } as unknown as CanvasRenderingContext2D & ImageBitmapRenderingContext);
});

describe("createAddOnReader", () => {
  it("adds the digits beside the barcode", async () => {
    readBarcodes.mockResolvedValue([{ text: "007678300599057260" }]);

    expect(await createAddOnReader()(UPC, video)).toBe("07678300599057260");
  });

  it("ignores the add-on of another barcode in view", async () => {
    readBarcodes.mockResolvedValue([{ text: "007183100395908680" }]);

    expect(await createAddOnReader()(UPC, video)).toBeNull();
  });

  it("passes an ISBN on without looking for an add-on", async () => {
    expect(await createAddOnReader()("9780553572605", video)).toBe("9780553572605");
    expect(readBarcodes).not.toHaveBeenCalled();
  });

  it("gives the barcode alone once it seems to have no add-on, or the reader won't load", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    readBarcodes.mockRejectedValue(new Error("offline"));
    const complete = createAddOnReader();

    const answers: (string | null)[] = [];
    for (let frame = 0; frame < 10; frame++) answers.push(await complete(UPC, video));

    expect(answers).toEqual([...Array(9).fill(null), UPC]);
  });
});

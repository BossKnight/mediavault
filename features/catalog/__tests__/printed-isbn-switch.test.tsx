// @vitest-environment jsdom
import { DecompressionStream } from "node:stream/web";
import { gzipSync } from "node:zlib";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PrintedIsbnSwitch } from "@/features/catalog/printed-isbn-switch";
import { usePrintedIsbn } from "@/features/catalog/use-printed-isbn";
import type { MediaType } from "@/types/media";

const { getText, destroy } = vi.hoisted(() => ({ getText: vi.fn(), destroy: vi.fn() }));
vi.mock("tesseract-wasm", () => ({
  OCRClient: class {
    loadModel = async () => {};
    loadImage = async () => {};
    getText = getText;
    destroy = destroy;
  },
}));

const video = { videoWidth: 720, videoHeight: 1280 } as HTMLVideoElement;

function Switch({ mediaType = "BOOK" }: { mediaType?: MediaType }) {
  return <PrintedIsbnSwitch mediaType={mediaType} printed={usePrintedIsbn()} />;
}

beforeEach(() => {
  getText.mockReset();
  destroy.mockReset();
  vi.stubGlobal("DecompressionStream", DecompressionStream);
  vi.stubGlobal("fetch", async () => new Response(new Uint8Array(gzipSync("data"))));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    translate: () => {},
    rotate: () => {},
    drawImage: () => {},
    getImageData: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
  } as unknown as CanvasRenderingContext2D & ImageBitmapRenderingContext);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("PrintedIsbnSwitch", () => {
  it("says what to do once it's ready, and goes back to barcodes", async () => {
    render(<Switch />);

    fireEvent.click(screen.getByRole("button", { name: "Read a printed ISBN" }));
    expect(screen.getByRole("status")).toHaveTextContent("Getting ready");
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Hold it level and close"));
    fireEvent.click(screen.getByRole("button", { name: "Back to barcodes" }));

    expect(screen.getByRole("button", { name: "Read a printed ISBN" })).toBeInTheDocument();
    expect(destroy).toHaveBeenCalledOnce();
  });

  it("points to the ISBN above a manga's barcode", async () => {
    render(<Switch mediaType="MANGA" />);

    fireEvent.click(screen.getByRole("button", { name: "Read a printed ISBN" }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("above the barcode"));
  });

  it("can be tried again when the download fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
    render(<Switch />);

    fireEvent.click(screen.getByRole("button", { name: "Read a printed ISBN" }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Check your connection"));
    expect(screen.getByRole("button", { name: "Read a printed ISBN" })).toBeEnabled();
  });
});

describe("usePrintedIsbn", () => {
  it("gives an ISBN once two frames agree on it", async () => {
    const { result } = renderHook(() => usePrintedIsbn());
    act(() => result.current.turnOn());
    await waitFor(() => expect(result.current.state).toBe("on"));
    const pages = ["ISBN 9780143111627", "ISBN 0-553-28628-5", "blurred", "ISBN 9780143111627"];
    pages.forEach((page) => getText.mockResolvedValueOnce(page));

    const answers: (string | null | undefined)[] = [];
    for (let frame = 0; frame < pages.length; frame++) answers.push(await result.current.reader?.read(video));

    expect(answers).toEqual([null, null, null, "9780143111627"]);
  });
});

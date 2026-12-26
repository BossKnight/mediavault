import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchImageSize, readImageSize } from "@/lib/game-boxes/image-size";
import { jpegBytes, pngBytes } from "@/lib/game-boxes/test-files";

afterEach(() => vi.unstubAllGlobals());

describe("readImageSize", () => {
  it("reads a JPEG's and a PNG's size", () => {
    expect(readImageSize(jpegBytes(1400, 1000))).toEqual({ width: 1400, height: 1000 });
    expect(readImageSize(pngBytes(710, 1000))).toEqual({ width: 710, height: 1000 });
  });

  it("returns null for part of a header, and for other files", () => {
    expect(readImageSize(jpegBytes(1400, 1000).subarray(0, 26))).toBeNull();
    expect(readImageSize(Buffer.from("<html>Not an image at all</html>"))).toBeNull();
    expect(readImageSize(Buffer.alloc(0))).toBeNull();
  });
});

describe("fetchImageSize", () => {
  it("reads the size of a download", async () => {
    vi.stubGlobal("fetch", async () => new Response(new Uint8Array(jpegBytes(640, 480))));

    expect(await fetchImageSize("https://images.launchbox-app.com/a.jpg")).toEqual({ width: 640, height: 480 });
  });

  it("returns null when the image is gone", async () => {
    vi.stubGlobal("fetch", async () => new Response("Gone", { status: 404 }));

    expect(await fetchImageSize("https://images.launchbox-app.com/a.jpg")).toBeNull();
  });
});

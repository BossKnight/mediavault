import { describe, expect, it } from "vitest";
import { PHONE_JPEG } from "@/lib/__tests__/jpeg-bytes";
import { removeJpegMetadata } from "@/lib/jpeg";

describe("removeJpegMetadata", () => {
  it("removes the location, camera details and comments", () => {
    const cleaned = removeJpegMetadata(PHONE_JPEG)!.toString("latin1");

    expect(cleaned).not.toMatch(/Exif|GPS|Photoshop|Taken/);
  });

  it("keeps everything that affects the picture", () => {
    const cleaned = removeJpegMetadata(PHONE_JPEG)!.toString("latin1");

    expect(cleaned).toMatch(/JFIF.*ICC_PROFILE.*tables.*scan/s);
    expect(cleaned.endsWith("\x01\x02\x03\xff\xd9")).toBe(true);
  });

  it.each([
    ["an empty file", Buffer.alloc(0)],
    ["another file type", Buffer.from("<svg onload='x'></svg>")],
    ["a file cut off before the picture", PHONE_JPEG.subarray(0, 40)],
    ["damaged headers", Buffer.from([0xff, 0xd8, 0x00, 0x01, 0x02, 0x03])],
  ])("refuses %s", (_name, bytes) => {
    expect(removeJpegMetadata(bytes)).toBeNull();
  });
});

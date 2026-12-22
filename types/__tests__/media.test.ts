import { describe, expect, it } from "vitest";
import { getDisplayCoverUrl, getDisplayTitle } from "@/types/media";

const baseMediaItem = { title: "Original Title", coverUrl: "https://example.com/cover.jpg" };

describe("getDisplayTitle", () => {
  it("uses the shared title when there's no override", () => {
    expect(getDisplayTitle({ titleOverride: null, mediaItem: baseMediaItem })).toBe("Original Title");
  });

  it("prefers a user override over the shared title", () => {
    expect(getDisplayTitle({ titleOverride: "My Title", mediaItem: baseMediaItem })).toBe("My Title");
  });

  it("falls back to the shared title when the override is blank", () => {
    expect(getDisplayTitle({ titleOverride: "   ", mediaItem: baseMediaItem })).toBe("Original Title");
  });
});

describe("getDisplayCoverUrl", () => {
  it("uses the shared cover when there's no override", () => {
    expect(getDisplayCoverUrl({ coverUrlOverride: null, mediaItem: baseMediaItem })).toBe(
      "https://example.com/cover.jpg",
    );
  });

  it("prefers a user override over the shared cover", () => {
    expect(
      getDisplayCoverUrl({ coverUrlOverride: "https://example.com/mine.jpg", mediaItem: baseMediaItem }),
    ).toBe("https://example.com/mine.jpg");
  });

  it("falls back to null when neither the override nor the shared cover exists", () => {
    expect(
      getDisplayCoverUrl({ coverUrlOverride: null, mediaItem: { ...baseMediaItem, coverUrl: null } }),
    ).toBeNull();
  });
});

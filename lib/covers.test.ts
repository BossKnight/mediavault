import { describe, expect, it } from "vitest";
import { bestCoverUrl, providerImageLoader } from "@/lib/covers";

describe("bestCoverUrl", () => {
  it.each([
    ["https://image.tmdb.org/t/p/w500/alien.jpg", "https://image.tmdb.org/t/p/w780/alien.jpg"],
    ["https://covers.openlibrary.org/b/id/8546720-M.jpg", "https://covers.openlibrary.org/b/id/8546720-L.jpg"],
    [
      "https://books.google.com/books/content?id=a&zoom=1&edge=curl&source=gbs_api",
      "https://books.google.com/books/content?id=a&zoom=1&source=gbs_api",
    ],
  ])("asks for the largest version of %s", (url, best) => {
    expect(bestCoverUrl(url)).toBe(best);
  });

  it("leaves other addresses and missing covers alone", () => {
    expect(bestCoverUrl("https://media.rawg.io/media/games/w500/a-M.jpg")).toBe("https://media.rawg.io/media/games/w500/a-M.jpg");
    expect(bestCoverUrl(null)).toBeNull();
  });
});

describe("providerImageLoader", () => {
  const load = (src: string, width: number) => providerImageLoader(src)?.({ src, width });

  it.each([
    ["https://image.tmdb.org/t/p/w780/alien.jpg", 128, "https://image.tmdb.org/t/p/w154/alien.jpg"],
    ["https://image.tmdb.org/t/p/w780/alien.jpg", 342, "https://image.tmdb.org/t/p/w342/alien.jpg"],
    ["https://image.tmdb.org/t/p/w780/alien.jpg", 384, "https://image.tmdb.org/t/p/w500/alien.jpg"],
    ["https://media.rawg.io/media/games/456/a.jpg", 128, "https://media.rawg.io/media/resize/420/-/games/456/a.jpg"],
    ["https://media.rawg.io/media/screenshots/1/a.jpg", 384, "https://media.rawg.io/media/resize/1280/-/screenshots/1/a.jpg"],
    ["https://covers.openlibrary.org/b/id/8546720-L.jpg", 128, "https://covers.openlibrary.org/b/id/8546720-M.jpg"],
    [
      "https://images.igdb.com/igdb/image/upload/t_1080p/co1.jpg",
      128,
      "https://images.igdb.com/igdb/image/upload/t_cover_big/co1.jpg",
    ],
    [
      "https://images.igdb.com/igdb/image/upload/t_1080p/co1.jpg",
      384,
      "https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co1.jpg",
    ],
  ])("asks the provider for the next size up: %s at %i", (url, width, expected) => {
    expect(load(url, width)).toBe(expected);
  });

  it.each([
    "https://image.tmdb.org/t/p/original/alien.jpg",
    "https://media.rawg.io/media/resize/640/-/games/456/a.jpg",
    "https://covers.openlibrary.org/b/id/8546720.jpg",
    "https://images.igdb.com/other/co1.jpg",
  ])("loads %s straight from the provider, though its sizes aren't known", (url) => {
    expect(load(url, 384)).toBe(url);
  });

  it("resizes box scans to one size, wherever they show", () => {
    const scan = "https://gamesdb-images.launchbox-app.com/r2_a.png";
    const resized = `/_next/image?url=${encodeURIComponent(scan)}&w=640&q=75`;

    expect(load(scan, 128)).toBe(resized);
    expect(load(scan, 1200)).toBe(resized);
  });

  it("uses the largest size when none is wide enough", () => {
    expect(load("https://covers.openlibrary.org/b/id/1-L.jpg", 640)).toBe("https://covers.openlibrary.org/b/id/1-L.jpg");
  });

  it("leaves providers without sizes, and lookalike addresses, to Next's optimizer", () => {
    expect(providerImageLoader("https://media.versedb.com/a.webp")).toBeUndefined();
    expect(providerImageLoader("https://example.com/image.tmdb.org/t/p/w780/a.jpg")).toBeUndefined();
  });
});

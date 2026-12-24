import { describe, expect, it } from "vitest";
import { bestCoverUrl } from "@/lib/covers";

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

import { describe, expect, it } from "vitest";
import {
  readLayout,
  readMediaTypeParam,
  readSectionParam,
  readSectionSort,
  readSortParam,
  readStatusParam,
  sectionHref,
} from "@/lib/catalog-params";

describe("readMediaTypeParam", () => {
  it.each(["MOVIE", "TV", "GAME", "BOOK"])("accepts %s", (value) => {
    expect(readMediaTypeParam(value)).toBe(value);
  });

  it.each([null, undefined, "", "ALL", "movie", "PODCAST"])("rejects %s", (value) => {
    expect(readMediaTypeParam(value)).toBeUndefined();
  });
});

describe("readSectionParam", () => {
  it("reads a known section", () => {
    expect(readSectionParam("BOOK")).toBe("BOOK");
  });

  it.each([null, undefined, "", "ALL", "book"])("falls back to movies for %s", (value) => {
    expect(readSectionParam(value)).toBe("MOVIE");
  });
});

describe("sectionHref", () => {
  it("links to a section of either list, leaving out the default type", () => {
    expect(sectionHref("OWNED", "MOVIE")).toBe("/vault");
    expect(sectionHref("WISHLIST", "GAME")).toBe("/wishlist?type=GAME");
  });
});

describe("readSectionSort", () => {
  it("offers the IMDb sort for movies and TV only", () => {
    expect(readSectionSort("imdb", "OWNED", "MOVIE")).toBe("imdb");
    expect(readSectionSort("imdb", "WISHLIST", "TV")).toBe("imdb");
    expect(readSectionSort("imdb", "OWNED", "GAME")).toBe("recent");
  });

  it("offers the user's own rating in the vault only", () => {
    expect(readSectionSort("rating", "OWNED", "BOOK")).toBe("rating");
    expect(readSectionSort("rating", "WISHLIST", "BOOK")).toBe("recent");
  });
});

describe("readStatusParam", () => {
  it.each(["PLAN_TO_WATCH", "IN_PROGRESS", "COMPLETED", "ON_HOLD", "DROPPED"])("accepts %s", (value) => {
    expect(readStatusParam(value)).toBe(value);
  });

  it.each([null, undefined, "", "ALL", "completed", "WATCHING"])("rejects %s", (value) => {
    expect(readStatusParam(value)).toBeUndefined();
  });
});

describe("readSortParam", () => {
  it.each(["recent", "title", "imdb", "rating"])("accepts %s", (value) => {
    expect(readSortParam(value)).toBe(value);
  });

  it.each([null, undefined, "", "TITLE", "oldest"])("falls back to recent for %s", (value) => {
    expect(readSortParam(value)).toBe("recent");
  });
});

describe("readLayout", () => {
  it("reads the saved list layout", () => {
    expect(readLayout("list")).toBe("list");
  });

  it.each([null, undefined, "", "grid", "table"])("defaults to thumbnails for %s", (value) => {
    expect(readLayout(value)).toBe("grid");
  });
});

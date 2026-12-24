import { describe, expect, it } from "vitest";
import {
  readLayout,
  readMediaTypeParam,
  readSectionParam,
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

describe("readStatusParam", () => {
  it.each(["PLAN_TO_WATCH", "IN_PROGRESS", "COMPLETED", "ON_HOLD", "DROPPED"])("accepts %s", (value) => {
    expect(readStatusParam(value)).toBe(value);
  });

  it.each([null, undefined, "", "ALL", "completed", "WATCHING"])("rejects %s", (value) => {
    expect(readStatusParam(value)).toBeUndefined();
  });
});

describe("readSortParam", () => {
  it.each(["recent", "title", "rating"])("accepts %s", (value) => {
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

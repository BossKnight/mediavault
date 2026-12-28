import { describe, expect, it } from "vitest";
import {
  readLayout,
  readMediaTypeParam,
  readSectionParam,
  hasTable,
  readSectionLayout,
  sectionLayouts,
  readDescendingParam,
  readSectionSort,
  readSortParam,
  sectionHref,
} from "@/lib/catalog-params";
import { MEDIA_TYPES } from "@/types/media";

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
  it.each(["OWNED", "WISHLIST"] as const)("opens every section but books by title when %s", (ownership) => {
    const sections = MEDIA_TYPES.filter((section) => section !== "BOOK");

    const sorts = sections.map((section) => readSectionSort(undefined, ownership, section));

    expect(new Set(sorts)).toEqual(new Set(["title"]));
    expect(readSectionSort(undefined, ownership, "BOOK")).toBe("author");
  });

  it("offers the IMDb sort for movies and TV only", () => {
    expect(readSectionSort("imdb", "OWNED", "MOVIE")).toBe("imdb");
    expect(readSectionSort("imdb", "WISHLIST", "TV")).toBe("imdb");
    expect(readSectionSort("imdb", "OWNED", "GAME")).toBe("title");
  });

  it("offers the author sort for books only, where it's the default", () => {
    expect(readSectionSort(undefined, "OWNED", "BOOK")).toBe("author");
    expect(readSectionSort("imdb", "WISHLIST", "BOOK")).toBe("author");
    expect(readSectionSort("recent", "OWNED", "BOOK")).toBe("recent");
    expect(readSectionSort("author", "OWNED", "COMIC")).toBe("title");
  });

  it("offers the user's own rating in the vault only", () => {
    expect(readSectionSort("rating", "OWNED", "BOOK")).toBe("rating");
    expect(readSectionSort("rating", "WISHLIST", "GAME")).toBe("title");
  });
});

describe("readSortParam", () => {
  it.each(["recent", "author", "title", "imdb", "rating"])("accepts %s", (value) => {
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

describe("sectionLayouts", () => {
  it.each(["BOOK", "COMIC", "MANGA"] as const)("offers cards in place of thumbnails for %s in the vault only", (section) => {
    expect(sectionLayouts("OWNED", section)).toEqual(["cards", "list"]);
    expect(sectionLayouts("WISHLIST", section)).toEqual(["grid", "list"]);
  });

  it.each(["MOVIE", "TV", "GAME"] as const)("keeps thumbnails for %s", (section) => {
    expect(sectionLayouts("OWNED", section)).toEqual(["grid", "list"]);
  });
});

describe("readSectionLayout", () => {
  it.each([
    { saved: "grid", section: "BOOK", shown: "cards" },
    { saved: "list", section: "BOOK", shown: "list" },
    { saved: "grid", section: "COMIC", shown: "cards" },
    { saved: "grid", section: "MANGA", shown: "cards" },
    { saved: "grid", section: "MOVIE", shown: "grid" },
    { saved: "cards", section: "MOVIE", shown: "grid" },
  ] as const)("shows $shown in $section when $saved is saved", ({ saved, section, shown }) => {
    expect(readSectionLayout(saved, "OWNED", section)).toBe(shown);
  });
});

describe("table sorts", () => {
  it("belong to the vault sections that have a table", () => {
    expect(readSectionSort("pages", "OWNED", "BOOK")).toBe("pages");
    expect(readSectionSort("pages", "WISHLIST", "BOOK")).toBe("author");
    expect(readSectionSort("pages", "OWNED", "COMIC")).toBe("title");
    expect(hasTable("OWNED", "MANGA")).toBe(true);
    expect(hasTable("OWNED", "MOVIE")).toBe(false);
  });

  it("run from Z to A only where there's an A to Z", () => {
    expect(readDescendingParam("desc", "publisher")).toBe(true);
    expect(readDescendingParam("desc", "recent")).toBe(false);
    expect(readDescendingParam(undefined, "publisher")).toBe(false);
  });
});

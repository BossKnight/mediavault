import { describe, expect, it } from "vitest";
import { comicFormat, formatOfBinding, formatToPreselect, mangaFormat, readBinding } from "@/lib/known-format";
import type { SavedTitle, UnifiedSearchResult } from "@/types/media";

describe("a book's format", () => {
  it.each([
    ["hardcover", undefined, "Hardcover"],
    ["Mass Market Paperback", undefined, "Mass Market Paperback"],
    ["Audio CD", undefined, "Audiobook"],
    // The Gods Themselves, Batman: Knightfall and Decluttering at the Speed of Life, as Open Library lists them.
    ["Paperback", "6.7 x 4.2 x 1 inches", "Mass Market Paperback"],
    ["Paperback", "7 x 4.2 x 1.2 inches", "Mass Market Paperback"],
    ["Paperback", "22 x  x  centimeters", "Paperback"],
    ["Paperback", "1.2 x 4.2 x 7 inches", "Mass Market Paperback"],
    ["paperback", "17.8 x 10.6 x 2 centimeters", "Mass Market Paperback"],
  ])("reads %j sized %j", (format, dimensions, expected) => {
    expect(formatOfBinding(readBinding(format, dimensions), "BOOK")).toBe(expected);
  });

  it.each([
    ["paperback", undefined],
    ["paperback", ""],
    ["paperback", "7 x 4.2 x 1.2"],
    ["paperback", "7.5 x 4.2 x 1 inches"],
    ["paperback", "6 x 6 x 0.5 inches"],
    ["paperback", "7 x  x  inches"],
    ["Library Binding", undefined],
    ["", "9 x 6 x 1 inches"],
    [undefined, undefined],
  ])("stays open for %j sized %j", (format, dimensions) => {
    expect(formatOfBinding(readBinding(format, dimensions), "BOOK")).toBeUndefined();
  });
});

describe("a comic's or manga's format from a book record", () => {
  it("needs no size, since each has one paperback format", () => {
    expect(formatOfBinding("Paperback", "COMIC")).toBe("Trade paperback");
    expect(formatOfBinding("Paperback", "MANGA")).toBe("Paperback");
    expect(formatOfBinding("Hardcover", "MANGA")).toBe("Hardcover");
  });

  it("is never an audiobook", () => {
    expect(formatOfBinding("Audiobook", "COMIC")).toBeUndefined();
  });
});

describe("comicFormat", () => {
  it.each([
    [{ name: "TMNT: The Last Ronin", format: "Hardcover", publication_type: "collected_edition" }, "Hardcover"],
    [{ name: "Spawn Compendium", format: "TPB", publication_type: "collected_edition" }, "Trade paperback"],
    [{ name: "Saga", format: "Standard", publication_type: "regular_series" }, "Single issue"],
    [{ name: "Wolverine: Old Man Logan", format: "Standard", publication_type: "collected_edition" }, undefined],
    [{ name: "TMNT: The Ultimate Collection", format: "Standard", publication_type: null }, undefined],
    [{ name: "Mask Omnibus", format: "Omnibus", publication_type: "collected_edition" }, undefined],
    [{ name: "Spider-Man Omnibus", format: "Hardcover", publication_type: "collected_edition" }, undefined],
    [{ name: "Batman: The Killing Joke", format: "Deluxe", publication_type: "collected_edition" }, undefined],
    [{ name: "Batman: The Long Halloween", format: null, publication_type: "limited_series" }, undefined],
  ])("reads %j", (series, expected) => {
    expect(comicFormat(series)).toBe(expected);
  });
});

describe("mangaFormat", () => {
  it.each([
    [{ name: "My Dress-Up Darling", format: "TPB" }, "Paperback"],
    [{ name: "JoJo's Bizarre Adventure: Phantom Blood", format: "Hardcover" }, "Hardcover"],
    [{ name: "Akira 35th Anniversary Box Set", format: "Hardcover" }, "Box set"],
    [{ name: "Berserk Deluxe Edition", format: "Deluxe" }, undefined],
    [{ name: "Chobits", format: null }, undefined],
  ])("reads %j", (series, expected) => {
    expect(mangaFormat(series)).toBe(expected);
  });
});

describe("formatToPreselect", () => {
  const book = { knownFormat: "Hardcover" } as UnifiedSearchResult;
  const saved: SavedTitle = { ownership: "OWNED", copies: [], isByTitle: false };

  it("is the known format, or null without one", () => {
    expect(formatToPreselect(book)).toBe("Hardcover");
    expect(formatToPreselect({ ...book, knownFormat: undefined })).toBeNull();
  });

  it("leaves out titles in the vault, so a copy isn't added twice", () => {
    expect(formatToPreselect({ ...book, ownedEntryId: "entry-1" })).toBeNull();
    expect(formatToPreselect({ ...book, saved })).toBeNull();
  });

  it("keeps it for a wishlist title, and for another title of the same name", () => {
    expect(formatToPreselect({ ...book, saved: { ...saved, ownership: "WISHLIST" } })).toBe("Hardcover");
    expect(formatToPreselect({ ...book, saved: { ...saved, isByTitle: true } })).toBe("Hardcover");
  });
});

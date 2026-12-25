import { describe, expect, it } from "vitest";
import {
  barcodeKind,
  cleanBarcodeInput,
  isCompleteBarcodeLength,
  isFinishedBarcode,
  isReadableBarcode,
  withoutEanZero,
  withRecentCode,
} from "@/lib/barcode-input";

describe("cleanBarcodeInput", () => {
  it("strips hyphens and spaces, as often appear when copying a printed ISBN", () => {
    expect(cleanBarcodeInput("978-0-261-10358-7")).toBe("9780261103587");
    expect(cleanBarcodeInput("978 0 261 10358 7")).toBe("9780261103587");
  });

  it("uppercases a trailing ISBN-10 check character", () => {
    expect(cleanBarcodeInput("047174585x")).toBe("047174585X");
  });

  it("drops any other stray characters", () => {
    expect(cleanBarcodeInput("ISBN: 9780261103587")).toBe("9780261103587");
  });
});

describe("book barcodes", () => {
  it("drops the price beside an ISBN's barcode", () => {
    expect(cleanBarcodeInput("978055357260551299")).toBe("9780553572605");
  });

  it("waits for an older paperback's 5 digits while it's typed", () => {
    expect(isFinishedBarcode("076783005990", "BOOK")).toBe(false);
    expect(isFinishedBarcode("07678300599057260", "BOOK")).toBe(true);
    expect(isFinishedBarcode("0553572601", "BOOK")).toBe(true);
  });
});

describe("isCompleteBarcodeLength", () => {
  it("accepts ISBN-10 (10 digits)", () => {
    expect(isCompleteBarcodeLength("0345275608", "MOVIE")).toBe(true);
  });

  it("accepts EAN-8", () => {
    expect(isCompleteBarcodeLength("12345670", "MOVIE")).toBe(true);
  });

  it("accepts UPC-A (12 digits)", () => {
    expect(isCompleteBarcodeLength("012345678905", "MOVIE")).toBe(true);
  });

  it("accepts ISBN-13/EAN-13", () => {
    expect(isCompleteBarcodeLength("9780345275608", "MOVIE")).toBe(true);
  });

  it("rejects a code still being typed", () => {
    expect(isCompleteBarcodeLength("97803", "MOVIE")).toBe(false);
  });

  it("rejects a length no real barcode uses", () => {
    expect(isCompleteBarcodeLength("123456789", "MOVIE")).toBe(false);
  });
});

describe("isFinishedBarcode", () => {
  it.each([
    ["EAN-8", "96385074"],
    ["ISBN-10", "0345275608"],
    ["ISBN-10 ending in X", "080442957X"],
    ["UPC-A", "043396530218"],
    ["EAN-13", "9780261103573"],
  ])("accepts a full %s", (_name, code) => {
    expect(isFinishedBarcode(code, "MOVIE")).toBe(true);
  });

  it("rejects the start of a longer barcode, even at a real barcode's length", () => {
    expect(isFinishedBarcode("04339653", "MOVIE")).toBe(false);
    expect(isFinishedBarcode("0433965302", "MOVIE")).toBe(false);
  });

  it("rejects a wrong check digit, a misplaced X, and an empty code", () => {
    expect(isFinishedBarcode("043396530219", "MOVIE")).toBe(false);
    expect(isFinishedBarcode("04339653021X", "MOVIE")).toBe(false);
    expect(isFinishedBarcode("", "MOVIE")).toBe(false);
  });
});

describe("comic barcodes", () => {
  it("accepts the lengths with an add-on only for comics", () => {
    expect(isCompleteBarcodeLength("76194134174305011", "COMIC")).toBe(true);
    expect(isCompleteBarcodeLength("07148602457605", "COMIC")).toBe(true);
    expect(isCompleteBarcodeLength("76194134174305011", "MOVIE")).toBe(false);
  });

  it("waits for the add-on while a barcode is typed, but not after an ISBN", () => {
    expect(isFinishedBarcode("761941341743", "COMIC")).toBe(false);
    expect(isFinishedBarcode("76194134174305011", "COMIC")).toBe(true);
    expect(isFinishedBarcode("9781607066019", "COMIC")).toBe(true);
  });

  it("drops the leading zero scanners add to a 12-digit barcode", () => {
    expect(withoutEanZero("0761941341743")).toBe("761941341743");
    expect(withoutEanZero("076194134174305011")).toBe("76194134174305011");
    expect(withoutEanZero("071486024576")).toBe("071486024576");
    expect(withoutEanZero("9781607066019")).toBe("9781607066019");
  });
});

describe("withRecentCode", () => {
  it("adds a new code to the front", () => {
    expect(withRecentCode(["a", "b"], "c")).toEqual(["c", "a", "b"]);
  });

  it("moves an existing code to the front instead of duplicating it", () => {
    expect(withRecentCode(["a", "b", "c"], "b")).toEqual(["b", "a", "c"]);
  });

  it("caps the list at the given max", () => {
    expect(withRecentCode(["a", "b", "c"], "d", 3)).toEqual(["d", "a", "b"]);
  });
});

describe("isReadableBarcode", () => {
  it.each([
    ["a UPC-A", "043396530218", "MOVIE", true],
    ["a misread UPC-A", "043396530219", "MOVIE", false],
    ["an 8-digit code, which may be a UPC-E", "01234560", "GAME", true],
    ["an ISBN-10 ending in X", "080442957X", "BOOK", true],
    ["a comic with its 5-digit add-on", "75960608839300111", "COMIC", true],
    ["a comic with a misread digit", "75960608839400111", "COMIC", false],
    ["an add-on outside comics", "75960608839300111", "MOVIE", false],
    ["nothing", "", "MOVIE", false],
  ] as const)("checks %s", (_name, code, mediaType, expected) => {
    expect(isReadableBarcode(code, mediaType)).toBe(expected);
  });
});

describe("barcodeKind", () => {
  it("tells apart the services that know each barcode", () => {
    const kinds = [
      barcodeKind("9780261103573", "COMIC"),
      barcodeKind("75960608839300111", "COMIC"),
      barcodeKind("043396530218", "GAME"),
    ];

    expect(kinds).toEqual(["isbn", "comic", "product"]);
  });
});

import { describe, expect, it } from "vitest";
import { copyIsbns, findInvalidBarcode } from "@/lib/copy-isbns";

const HARDCOVER = "9780553103540";
const PAPERBACK = "9780553573404";
const OLD_PAPERBACK_BARCODE = "07678300599057260";

describe("copyIsbns", () => {
  it("gives each copy the ISBN it was scanned by", () => {
    expect(copyIsbns(null, [{ barcode: HARDCOVER }, { barcode: PAPERBACK }])).toEqual([HARDCOVER, PAPERBACK]);
  });

  it("gives the title's ISBN to only one copy, when none has it", () => {
    expect(copyIsbns(PAPERBACK, [{ barcode: OLD_PAPERBACK_BARCODE }, { barcode: null }])).toEqual([PAPERBACK, null]);
    expect(copyIsbns(PAPERBACK, [{ barcode: null }, { barcode: "0553573403" }])).toEqual([null, "0553573403"]);
  });

  it("has nothing for no copies", () => expect(copyIsbns(PAPERBACK, [])).toEqual([]));
});

describe("findInvalidBarcode", () => {
  it("finds a mistyped number, but not one saved before", () => {
    const mistyped = { barcode: "9780553573405" };

    expect(findInvalidBarcode([mistyped], [], "BOOK")).toBe(mistyped.barcode);
    expect(findInvalidBarcode([mistyped], [mistyped], "BOOK")).toBeUndefined();
  });

  it("accepts an ISBN and an older paperback's barcode", () => {
    expect(findInvalidBarcode([{ barcode: PAPERBACK }, { barcode: OLD_PAPERBACK_BARCODE }, { barcode: null }], [], "BOOK")).toBeUndefined();
  });

  it("finds a mistyped game barcode", () => {
    expect(findInvalidBarcode([{ barcode: "850024479341" }], [], "GAME")).toBe("850024479341");
    expect(findInvalidBarcode([{ barcode: "850024479340" }], [], "GAME")).toBeUndefined();
  });
});

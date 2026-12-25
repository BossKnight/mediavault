import { describe, expect, it } from "vitest";
import { bookBarcodeProblem, isShopBarcode, paperbackIsbns } from "@/lib/book-barcode";

describe("paperbackIsbns", () => {
  // Read from real books, each checked against the ISBN printed on it.
  it.each([
    ["Batman, Bantam", "07678300599057260", "9780553572605"],
    ["I Will Fear No Evil, Berkley", "07183100395908680", "9780425086803"],
    ["Nemesis, Bantam", "07678300595228628", "9780553286281"],
  ])("works out the ISBN of %s", (_book, code, isbn) => {
    expect(paperbackIsbns(code)).toEqual([isbn]);
  });

  it("accepts the leading zero scanners add", () => {
    expect(paperbackIsbns("007678300599057260")).toEqual(["9780553572605"]);
  });

  it("gives every ISBN a publisher with several prefixes could mean", () => {
    expect(paperbackIsbns("03714500799134500")).toEqual(["9780765345004", "9780812345001"]);
  });

  it.each([
    ["an unknown publisher", "01234567890557260"],
    ["a barcode without its add-on", "076783005990"],
    ["an ISBN", "9780553572605"],
  ])("never guesses from %s", (_name, code) => {
    expect(paperbackIsbns(code)).toEqual([]);
  });
});

describe("bookBarcodeProblem", () => {
  it.each(["9780553572605", "0553572601", "043965548X", "9791032305690", "07678300599057260"])(
    "accepts %s",
    (code) => {
      expect(bookBarcodeProblem(code)).toBeNull();
    },
  );

  it.each([
    ["the add-on is missing", "076783005990", /5 small digits.*inside the front cover.*copyright page/],
    ["the publisher is unknown", "01234567890557260", /don't know this barcode's publisher.*copyright page/],
    ["it's another product", "4006381333931", /isn't a book's ISBN.*copyright page/],
  ])("says what to do when %s", (_case, code, message) => {
    expect(bookBarcodeProblem(code)).toMatch(message);
  });
});

describe("isShopBarcode", () => {
  it("is only a 12-digit barcode, with or without a scanner's leading zero", () => {
    const answers = ["076783005990", "0076783005990", "07678300599057260", "9780553572605"].map(isShopBarcode);

    expect(answers).toEqual([true, true, false, false]);
  });
});

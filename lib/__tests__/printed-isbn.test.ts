import { describe, expect, it } from "vitest";
import { findPrintedIsbn } from "@/lib/printed-isbn";

describe("findPrintedIsbn", () => {
  it.each([
    ["a 13-digit ISBN", "Books 2016\nISBN 9780143111627\nPrinted in", "9780143111627"],
    ["an SBN with a stray space", "Frank Loesser.\nSBN 425-015 60-2\n", "0425015602"],
    ["a label with its length", "ISBN-13: 978-0-14-311162-7", "9780143111627"],
    ["an ISBN-10 with its length", "ISBN-10: 0-553-28628-5", "0553286285"],
    ["an ISBN ending in X", "ISBN 0-439-65548-X (pbk.)", "043965548X"],
    ["letters misread for digits", "1SBN O-553-28628-5", "0553286285"],
    ["the printed book's rather than the ebook's", "ISBN 9780553286281 (ebook)\nISBN 9780143111627 (paperback)", "9780143111627"],
  ])("finds %s", (_case, text, isbn) => {
    expect(findPrintedIsbn(text)).toBe(isbn);
  });

  it.each([
    ["a misread digit", "ISBN 8780143111627"],
    ["a number without a label", "10 9 8 7 6 5 4 3 2 1\n0-553-28628-5"],
    ["nothing", ""],
  ])("finds nothing in %s", (_case, text) => {
    expect(findPrintedIsbn(text)).toBeNull();
  });
});

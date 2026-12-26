import { describe, expect, it } from "vitest";
import { formatPublicationDate, parsePublicationDate, readProviderDate } from "@/lib/publication-date";

describe("parsePublicationDate", () => {
  it.each([
    ["2009", "2009"],
    ["2009-03", "2009-03"],
    ["2009-03-05", "2009-03-05"],
    ["March 5, 2009", "2009-03-05"],
    ["Mar 05, 2009", "2009-03-05"],
    ["5th Sept. 2009", "2009-09-05"],
    [" October 1987 ", "1987-10"],
  ])("reads %s as %s", (text, date) => expect(parsePublicationDate(text)).toBe(date));

  it.each(["", "soon", "2009-13", "Feb 30, 2009", "Smarch 2009", "03/05/2009", "0009"])("refuses %s", (text) =>
    expect(parsePublicationDate(text)).toBeNull(),
  );
});

describe("readProviderDate", () => {
  it.each([
    ["c1994.", "1994"],
    ["03/05/2009", "2009"],
    ["Feb 30, 2009", "2009"],
    ["unknown", null],
    [undefined, null],
  ])("reads %s as %s", (text, date) => expect(readProviderDate(text)).toBe(date));
});

describe("formatPublicationDate", () => {
  it.each([
    ["2009", "2009"],
    ["2009-03", "Mar 2009"],
    ["2009-03-05", "Mar 5, 2009"],
  ])("shows %s as %s", (date, text) => expect(formatPublicationDate(date)).toBe(text));
});

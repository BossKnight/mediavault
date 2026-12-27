import { describe, expect, it } from "vitest";
import { BOOK_COUNTRIES, BOOK_LANGUAGES, readBookLanguage, readMarcCountry } from "@/lib/book-origin";

describe("readMarcCountry", () => {
  it.each([
    ["nyu", "United States"],
    ["onc", "Canada"],
    ["enk", "United Kingdom"],
    ["xna", "Australia"],
    ["fr ", "France"],
    ["GW", "Germany"],
    ["xx", null],
    ["unr", null],
    ["", null],
    [undefined, null],
  ])("reads %j as %j", (code, country) => {
    expect(readMarcCountry(code)).toBe(country);
  });
});

describe("readBookLanguage", () => {
  it.each([
    ["eng", "en"],
    ["fre", "fr"],
    ["en", "en"],
    ["pt-BR", "pt"],
    ["und", null],
    [undefined, null],
  ])("reads %j as %j", (code, language) => {
    expect(readBookLanguage(code)).toBe(language);
  });
});

it("lists each language and country once, by name", () => {
  expect(new Set(BOOK_LANGUAGES).size).toBe(BOOK_LANGUAGES.length);
  expect(new Set(BOOK_COUNTRIES).size).toBe(BOOK_COUNTRIES.length);
  expect(BOOK_LANGUAGES[0]).toBe("ar");
  expect(BOOK_COUNTRIES[0]).toBe("Argentina");
});

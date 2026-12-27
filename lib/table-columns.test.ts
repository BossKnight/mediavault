import { describe, expect, it } from "vitest";
import { copy, makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { tableColumns } from "@/lib/table-columns";
import type { CatalogEntry, ComicInfo, MediaType } from "@/types/media";

function entryOf(mediaType: MediaType, item: Partial<CatalogEntry["mediaItem"]>, fields: Partial<CatalogEntry> = {}) {
  const base = makeEntry(mediaType, fields);
  return { ...base, mediaItem: { ...base.mediaItem, ...item } };
}

/** A row as the table shows it, by heading. */
const rowOf = (entry: CatalogEntry) =>
  Object.fromEntries(tableColumns(entry.mediaItem.mediaType).map(({ label, read }) => [label, read(entry)]));

const avengers: ComicInfo = { seriesName: "Avengers", seriesStartYear: 2016, issueNumber: "8", publisher: "Marvel" };

describe("tableColumns for books", () => {
  const printing = { isbn: "9780670851089", format: "Hardcover", publisher: "Viking", pageCount: 816, publicationDate: "1993-10" };

  it("shows a printing's details", () => {
    const author = { name: "Stephen King", filedAs: "King, Stephen" };
    const shortGenres = ["Horror", "Classics", "Short stories", "Fantasy"];

    const row = rowOf(entryOf("BOOK", { title: "Nightmares & Dreamscapes", author }, { shortGenres, copies: [copy(printing)] }));

    expect(row).toEqual({
      Author: ["Stephen King"],
      Title: ["Nightmares & Dreamscapes"],
      Format: ["Hardcover"],
      Pages: ["816"],
      Publisher: ["Viking"],
      "Publication date": ["Oct 1993"],
      Genre: ["Horror, Classics, Short stories"],
    });
  });

  it("gives copies a line each only where they differ", () => {
    const paperback = copy({ format: "Paperback", publicationDate: "1994" });

    const row = rowOf(entryOf("BOOK", {}, { copies: [copy(printing), copy(printing), paperback] }));

    expect(row).toMatchObject({ Pages: ["816", null], "Publication date": ["Oct 1993", "1994"] });
  });

  it("shows copies that differ only by ISBN once", () => {
    const row = rowOf(entryOf("BOOK", {}, { copies: [copy(printing), copy({ ...printing, isbn: "9780450610097" })] }));

    expect(row).toMatchObject({ Format: ["Hardcover"], Pages: ["816"] });
  });

  it("falls back to the book's own year, and leaves the rest blank", () => {
    const row = rowOf(entryOf("BOOK", { releaseDate: "1992-01-01T00:00:00.000Z" }));

    expect(row).toMatchObject({ Author: [null], Genre: [null], "Publication date": ["1992"] });
  });
});

describe("tableColumns for comics", () => {
  it.each([
    ["an issue", "Avengers #8", avengers, "Avengers", "Avengers (2016)", "#8"],
    ["a run the list already tells apart", "Avengers #8", avengers, "Avengers (2016)", "Avengers (2016)", "#8"],
    ["a collection", "Avengers Vol. 1: War", { ...avengers, issueNumber: "1" }, "Avengers", "Avengers (2016)", "Vol. 1: War"],
    ["a renamed issue", "My favorite", avengers, "Avengers", "Avengers (2016)", "#8"],
    ["one with no number", "The Haunted Mask", null, "Goosebumps Graphic Novels", "Goosebumps Graphic Novels", "The Haunted Mask"],
    ["one outside any series", "Watchmen", null, undefined, "Watchmen", null],
  ])("names %s", (_name, title, comic, seriesLabel, series, issue) => {
    const row = rowOf(entryOf("COMIC", { title, comic }, { seriesLabel }));

    expect(row).toMatchObject({ Series: [series], Issue: [issue] });
  });
});

describe("tableColumns for manga", () => {
  it("shows the volumes owned and when the first came out", () => {
    const comic = { ...avengers, publisher: "VIZ Media", firstVolumeDate: "2003-08-16T00:00:00.000Z" };

    const row = rowOf(entryOf("MANGA", { title: "Naruto", comic }, { volumeRuns: "1–3" }));

    expect(row).toEqual({
      Series: ["Naruto"],
      "Volumes owned": ["1–3"],
      Publisher: ["VIZ Media"],
      "Release date": ["Aug 16, 2003"],
    });
  });
});

it("has no table for the other sections", () => {
  expect(tableColumns("MOVIE")).toEqual([]);
});

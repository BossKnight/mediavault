import { describe, expect, it } from "vitest";
import { buildFilter, buildSectionFilters, matchesChoices } from "@/lib/section-filters";
import { makeTag, type TaggedEntry } from "@/lib/section-tags";
import type { FilterKey, MediaType } from "@/types/media";

const tagged = (key: FilterKey, ...tags: ReturnType<typeof makeTag>[][]): TaggedEntry[] =>
  tags.map((entryTags, index) => ({ id: String(index), count: 1, tags: { [key]: entryTags } }));
const counts = (entries: TaggedEntry[], mediaType: MediaType, key: FilterKey = "format") =>
  buildFilter(entries, { ownership: "OWNED", mediaType }, key).options.map(({ label, count }) => [label, count]);

describe("buildFilter", () => {
  it("counts a game on each of its platforms, from A to Z by full name", () => {
    const ps5 = makeTag("PS5", { label: "PlayStation 5" });
    const n64 = makeTag("N64", { label: "Nintendo 64" });
    const entries = tagged("format", [ps5, n64], [ps5]);

    expect(buildFilter(entries, { ownership: "OWNED", mediaType: "GAME" }, "format")).toEqual({
      key: "format",
      total: 2,
      options: [
        { value: "N64", label: "Nintendo 64", count: 1 },
        { value: "PS5", label: "PlayStation 5", count: 2 },
      ],
    });
  });

  it("always lists the disc formats, VHS included, before any other", () => {
    expect(counts(tagged("format", [makeTag("LaserDisc")], [makeTag("dvd")]), "MOVIE")).toEqual([
      ["VHS", 0],
      ["DVD", 1],
      ["Blu-Ray", 0],
      ["4K UHD", 0],
      ["LaserDisc", 1],
    ]);
  });

  it("always lists both kinds of book, and Not set only when a book needs it", () => {
    expect(counts([], "BOOK")).toEqual([["Fiction", 0], ["Non-fiction", 0]]);
    expect(counts(tagged("format", [makeTag("Not set")]), "BOOK")).toHaveLength(3);
  });

  it("files by the sort key, with unknown last", () => {
    const entries = tagged(
      "author",
      [makeTag("Unknown author", { sortKey: null })],
      [makeTag("Stephen King", { sortKey: "King, Stephen" })],
      [makeTag("Joe Hill", { sortKey: "Hill, Joe" })],
    );

    expect(counts(entries, "BOOK", "author").map(([label]) => label)).toEqual(["Joe Hill", "Stephen King", "Unknown author"]);
  });

  it("totals volumes for manga", () => {
    const [naruto, monster] = tagged("series", [makeTag("Naruto")], [makeTag("Monster")]);
    const entries = [{ ...naruto!, count: 12 }, { ...monster!, count: 0 }];

    expect(buildFilter(entries, { ownership: "OWNED", mediaType: "MANGA" }, "series")).toMatchObject({
      total: 12,
      countsVolumes: true,
    });
  });

  it("puts years inside their decades, newest first, with no date last", () => {
    const entries = tagged(
      "date",
      [makeTag("1990s"), makeTag("1994")],
      [makeTag("No date", { sortKey: null })],
      [makeTag("2010s"), makeTag("2010")],
      [makeTag("1990s"), makeTag("1999")],
    );

    expect(buildFilter(entries, { ownership: "OWNED", mediaType: "MOVIE" }, "date").options).toEqual([
      { value: "2010s", label: "2010s", count: 1, years: [{ value: "2010", label: "2010", count: 1 }] },
      {
        value: "1990s",
        label: "1990s",
        count: 2,
        years: [
          { value: "1999", label: "1999", count: 1 },
          { value: "1994", label: "1994", count: 1 },
        ],
      },
      { value: "No date", label: "No date", count: 1 },
    ]);
  });

  it("lists only the formats wanted on the wishlist", () => {
    const entries = tagged("format", [makeTag("DVD")]);

    expect(buildFilter(entries, { ownership: "WISHLIST", mediaType: "MOVIE" }, "format").options).toHaveLength(1);
  });
});

describe("buildSectionFilters", () => {
  it("counts what the other filters leave, but every option of its own", () => {
    const entry = (id: string, platform: string, genre: string): TaggedEntry => ({
      id,
      count: 1,
      tags: { format: [makeTag(platform)], genre: [makeTag(genre)] },
    });
    const entries = [entry("1", "PS2", "Racing"), entry("2", "PS2", "RPG"), entry("3", "Wii", "Racing")];

    const [platforms, genres] = buildSectionFilters(entries, { ownership: "OWNED", mediaType: "GAME" }, { format: "PS2" });

    expect(platforms).toMatchObject({ total: 3, options: [{ value: "PS2", count: 2 }, { value: "Wii", count: 1 }] });
    expect(genres).toMatchObject({ total: 2, options: [{ value: "Racing", count: 1 }, { value: "RPG", count: 1 }] });
  });
});

describe("matchesChoices", () => {
  const entry = { tags: { format: [makeTag("Fiction")], author: [makeTag("Joe Hill")] } };

  it("needs every choice to fit, ignoring case", () => {
    expect(matchesChoices(entry, { format: "fiction", author: "joe hill" })).toBe(true);
    expect(matchesChoices(entry, { format: "Non-fiction", author: "Joe Hill" })).toBe(false);
    expect(matchesChoices(entry, {})).toBe(true);
    expect(matchesChoices({ tags: {} }, { series: "Batman" })).toBe(false);
  });
});

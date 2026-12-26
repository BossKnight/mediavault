import { describe, expect, it } from "vitest";
import { buildFilter, makeTag, matchesChoices, type TaggedEntry } from "@/lib/section-filters";
import type { FilterKey, MediaType } from "@/types/media";

const tagged = (key: FilterKey, ...tags: ReturnType<typeof makeTag>[][]): TaggedEntry[] =>
  tags.map((entryTags, index) => ({ id: String(index), tags: { [key]: entryTags } }));
const counts = (entries: TaggedEntry[], mediaType: MediaType, key: FilterKey = "format") =>
  buildFilter(entries, mediaType, key).options.map(({ label, count }) => [label, count]);

describe("buildFilter", () => {
  it("counts a game on each of its platforms, from A to Z by full name", () => {
    const ps5 = makeTag("PS5", { label: "PlayStation 5" });
    const n64 = makeTag("N64", { label: "Nintendo 64" });
    const entries = tagged("format", [ps5, n64], [ps5]);

    expect(buildFilter(entries, "GAME", "format")).toEqual({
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
    const entries = tagged("series", [makeTag("Naruto", { count: 12 })], [makeTag("Monster", { count: 0 })]);

    expect(buildFilter(entries, "MANGA", "series").total).toBe(12);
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

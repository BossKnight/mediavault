import { describe, expect, it } from "vitest";
import { copy, makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { columnValue, reverseGroups, sortByValue } from "@/lib/column-sort";

const entries = ["a", "b", "c", "d"].map((id) => ({ id }));
const idsOf = (sorted: { id: string }[]) => sorted.map(({ id }) => id).join("");

describe("sortByValue", () => {
  const pages = new Map<string, number | null>([["a", 90], ["b", null], ["c", 816], ["d", 90]]);

  it("keeps blanks last and ties in order, both ways", () => {
    expect(idsOf(sortByValue(entries, pages, false))).toBe("adcb");
    expect(idsOf(sortByValue(entries, pages, true))).toBe("cadb");
  });

  it("reads numbers in text by value", () => {
    const issues = new Map([["a", "#10"], ["b", "#2"], ["c", "#1"], ["d", "#2"]]);

    expect(idsOf(sortByValue(entries, issues, false))).toBe("cbda");
  });
});

describe("reverseGroups", () => {
  it("turns the groups around but not what's in them, with the ungrouped last", () => {
    const authors: Record<string, string | null> = { a: "King", b: "King", c: "Stine", d: null };

    expect(idsOf(reverseGroups(entries, ({ id }) => authors[id] ?? null))).toBe("cabd");
  });
});

describe("columnValue", () => {
  it("reads a book's first copy that says", () => {
    const entry = makeEntry("BOOK", { copies: [copy({ format: "Hardcover" }), copy({ pageCount: 128 })] });

    expect(columnValue(entry, "pages")).toBe(128);
    expect(columnValue(entry, "publisher")).toBeNull();
  });

  it("counts a manga's volumes", () => {
    const entry = makeEntry("MANGA", { copies: [copy({ volumes: [1, 2] }), copy({ volumes: [2, 3] })] });

    expect(columnValue(entry, "issue")).toBe(3);
    expect(columnValue(makeEntry("MANGA"), "issue")).toBeNull();
  });
});

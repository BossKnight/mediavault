import { describe, expect, it } from "vitest";
import { describeSeasons, parseSeasonList, seasonChoices } from "@/lib/seasons";

describe("parseSeasonList", () => {
  it("parses comma-separated season numbers", () => {
    expect(parseSeasonList("1, 2, 6")).toEqual([1, 2, 6]);
  });

  it("parses space-separated season numbers", () => {
    expect(parseSeasonList("1 2 6")).toEqual([1, 2, 6]);
  });

  it("sorts and deduplicates out-of-order input", () => {
    expect(parseSeasonList("6, 1, 2, 1, 6")).toEqual([1, 2, 6]);
  });

  it.each([
    ["1-3, 5", [1, 2, 3, 5]],
    ["S1-S3", [1, 2, 3]],
    ["Season 1 & 2", [1, 2]],
    ["Seasons 1 to 3 and 6", [1, 2, 3, 6]],
    ["2.0", [2]],
  ])("reads %s", (input, seasons) => {
    expect(parseSeasonList(input)).toEqual(seasons);
  });

  it.each(["3-1", "0", "-3", "1, two", "3-Jan", "1-9999"])("refuses %s rather than drop part of it", (input) => {
    expect(parseSeasonList(input)).toBeNull();
  });

  it("returns an empty array for blank input", () => {
    expect(parseSeasonList("")).toEqual([]);
    expect(parseSeasonList("   ")).toEqual([]);
  });
});

describe("seasonChoices", () => {
  const upTo = (last: number) => Array.from({ length: last }, (_, index) => index + 1);

  it("offers every season of a show with a known count", () => {
    expect(seasonChoices(6, 0, []).choices).toEqual(upTo(6));
  });

  it("starts with a first few when the count is unknown or very long", () => {
    expect(seasonChoices(null, 0, []).choices).toEqual(upTo(10));
    expect(seasonChoices(56, 0, []).choices).toEqual(upTo(40));
  });

  it("offers more on request, even past the known count", () => {
    expect(seasonChoices(6, 10, []).choices).toEqual(upTo(16));
  });

  it("always offers seasons already chosen", () => {
    expect(seasonChoices(2, 0, [2, 30]).choices).toEqual([1, 2, 30]);
  });

  it("stops at the highest season the API accepts", () => {
    expect(seasonChoices(null, 480, []).hasMore).toBe(true);
    const last = seasonChoices(null, 490, []);
    expect(last.choices).toHaveLength(500);
    expect(last.hasMore).toBe(false);
  });
});

describe("describeSeasons", () => {
  it("collapses runs of seasons", () => {
    expect(describeSeasons([4])).toBe("Season 4");
    expect(describeSeasons([5, 4])).toBe("Seasons 4–5");
    expect(describeSeasons([1, 2, 3, 6])).toBe("Seasons 1–3, 6");
    expect(describeSeasons([1, 3, 5])).toBe("Seasons 1, 3, 5");
  });

  it("says complete series, or nothing", () => {
    expect(describeSeasons([], true)).toBe("Complete series");
    expect(describeSeasons([])).toBe("");
  });
});

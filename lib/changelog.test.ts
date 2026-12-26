import { describe, expect, it } from "vitest";
import { type ChangelogDay, combineChanges, formatChangelogDate, getPublishedDays } from "@/lib/changelog";

function publishedDates(dates: string[], now: string) {
  const days: ChangelogDay[] = dates.map((date) => ({ date, title: "Sample", sections: {} }));
  return getPublishedDays(days, new Date(now)).map((day) => day.date);
}

describe("getPublishedDays", () => {
  it.each([
    ["winter", "2026-12-25", "2026-12-26T07:59:59Z", "2026-12-26T08:00:00Z"],
    ["summer", "2026-07-04", "2026-07-05T06:59:59Z", "2026-07-05T07:00:00Z"],
    ["the day clocks go forward", "2027-03-14", "2027-03-15T06:59:59Z", "2027-03-15T07:00:00Z"],
    ["the day clocks go back", "2026-11-01", "2026-11-02T07:59:59Z", "2026-11-02T08:00:00Z"],
    ["the end of a year", "2026-12-31", "2027-01-01T07:59:59Z", "2027-01-01T08:00:00Z"],
  ])("hides a day until midnight Pacific: %s", (_season, date, lastSecond, midnight) => {
    expect(publishedDates([date], lastSecond)).toEqual([]);
    expect(publishedDates([date], midnight)).toEqual([date]);
  });

  it("keeps earlier days, in the same order, while today is hidden", () => {
    expect(publishedDates(["2026-12-26", "2026-12-25", "2026-12-23"], "2026-12-26T20:00:00Z")).toEqual([
      "2026-12-25",
      "2026-12-23",
    ]);
  });
});

describe("formatChangelogDate", () => {
  it("shows the day as written, whatever the time zone", () => {
    expect(formatChangelogDate("2026-12-25")).toBe("December 25, 2026");
    expect(formatChangelogDate("2026-01-01")).toBe("January 1, 2026");
  });
});

describe("combineChanges", () => {
  it("joins a day's changes under each section, with the newest day first", () => {
    const days = combineChanges({
      "./changelog-entries/2026-12-26/day.ts": { headline: "older day", sections: { TV: { new: ["Older."] } } },
      "./changelog-entries/2026-12-27/boxes.ts": {
        headline: "real game boxes",
        sections: { GAME: { new: ["Boxes."] }, APP: { fixed: ["Search."] } },
      },
      "./changelog-entries/2026-12-27/spin-offs.ts": {
        headline: "IMDb ratings",
        sections: { GAME: { new: ["Regions."], fixed: ["Order."] } },
      },
    });

    expect(days).toEqual([
      {
        date: "2026-12-27",
        title: "Real game boxes and IMDb ratings",
        sections: { APP: { new: [], fixed: ["Search."] }, GAME: { new: ["Boxes.", "Regions."], fixed: ["Order."] } },
      },
      { date: "2026-12-26", title: "Older day", sections: { TV: { new: ["Older."], fixed: [] } } },
    ]);
  });

  it("titles a day by its first three headlines, or generally when it has none", () => {
    const sections = { APP: { fixed: ["Fixed."] } };

    const days = combineChanges({
      "./2026-12-27/a.ts": { headline: "one", sections },
      "./2026-12-27/b.ts": { sections },
      "./2026-12-27/c.ts": { headline: "two", sections },
      "./2026-12-27/d.ts": { headline: "three", sections },
      "./2026-12-27/e.ts": { headline: "four", sections },
      "./2026-12-26/a.ts": { sections },
    });

    expect(days.map((day) => day.title)).toEqual(["One, two, and three", "Small improvements and fixes"]);
  });
});

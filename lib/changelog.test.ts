import { describe, expect, it } from "vitest";
import { type ChangelogDay, formatChangelogDate, getPublishedDays } from "@/lib/changelog";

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

import { describe, expect, it } from "vitest";
import { makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { comicAge, languageName, publicationDates, publicationHeading } from "@/lib/publication-facts";
import type { CatalogEntry } from "@/types/media";

const comic = { seriesName: "Saga", seriesStartYear: 2012, issueNumber: "5", publisher: null };

describe("publicationHeading", () => {
  it("sets a single issue's number apart, with its series' year", () => {
    expect(publicationHeading("Saga #5", comic)).toEqual({ name: "Saga", startYear: 2012, badge: "#5", subtitle: null });
  });

  it("sets a collection's volume and name apart", () => {
    expect(publicationHeading("Saga Vol. 5", comic)).toMatchObject({ name: "Saga", badge: "Vol. 5", subtitle: null });
    expect(publicationHeading("Saga Vol. 5: The Coffin", comic)).toMatchObject({ badge: "Vol. 5", subtitle: "The Coffin" });
  });

  it("leaves a title of the user's own, or one without a number, as it is", () => {
    expect(publicationHeading("My Saga", comic)).toMatchObject({ name: "My Saga", badge: null });
    expect(publicationHeading("Saga", { ...comic, issueNumber: null })).toMatchObject({ name: "Saga", badge: null });
    expect(publicationHeading("Saga", null)).toMatchObject({ name: "Saga", badge: null });
  });
});

describe("publicationDates", () => {
  const dates = (releaseDate: string | null, details: Partial<NonNullable<CatalogEntry["mediaItem"]["comic"]>> = {}) =>
    publicationDates({ ...makeEntry("COMIC").mediaItem, releaseDate, comic: { ...comic, ...details } });

  it("gives a comic's release and cover dates", () => {
    expect(dates("2017-06-07T00:00:00.000Z", { coverDate: "2017-08-01T00:00:00.000Z" })).toEqual([
      { label: "Release", date: "Jun 7, 2017" },
      { label: "Cover", date: "Aug 2017" },
    ]);
  });

  it("gives only the year when that is all that's known", () => {
    expect(dates("2024-01-01T00:00:00.000Z")).toEqual([{ label: "Release", date: "2024" }]);
  });

  it("doesn't pass a cover date off as a release", () => {
    const coverDate = "1963-09-01T00:00:00.000Z";
    expect(dates(coverDate, { coverDate })).toEqual([{ label: "Cover", date: "Sep 1963" }]);
  });

  it("gives a manga's first and latest volumes, once when there's only one", () => {
    const firstVolumeDate = "2020-04-14T00:00:00.000Z";
    const first = { label: "First volume", date: "Apr 14, 2020" };

    expect(dates(null, { firstVolumeDate, latestVolumeDate: "2026-04-21T00:00:00.000Z" })).toEqual([
      first,
      { label: "Latest volume", date: "Apr 21, 2026" },
    ]);
    expect(dates(null, { firstVolumeDate, latestVolumeDate: firstVolumeDate })).toEqual([first]);
  });

  it("is empty when no date is known", () => {
    expect(dates(null)).toEqual([]);
  });
});

it.each([
  ["2017-06-07", "Modern Age"],
  ["1985-01-01", "Modern Age"],
  ["1984-12-01", "Bronze Age"],
  ["1963-09-01", "Silver Age"],
  ["1938-06-01", "Golden Age"],
  ["1937-03-01", null],
])("files %s under %s", (date, age) => {
  expect(comicAge(date)).toBe(age);
});

it("names a language from its code", () => {
  expect(languageName("en")).toBe("English");
});

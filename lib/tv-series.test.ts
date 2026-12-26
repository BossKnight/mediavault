import { describe, expect, it } from "vitest";
import { effectiveSeries } from "@/lib/movie-series";
import { sortBySeries } from "@/lib/series-order";
import { automaticShowSeries } from "@/lib/tv-series";

const show = (title: string) => ({ mediaType: "TV" as const, title, externalId: "1", seriesName: null });

describe("automaticShowSeries", () => {
  it.each([
    ["Teenage Mutant Ninja Turtles", "Teenage Mutant Ninja Turtles"],
    ["Rise of the Teenage Mutant Ninja Turtles", "Teenage Mutant Ninja Turtles"],
    ["The Super Mario Bros. Super Show!", "Super Mario"],
    ["the adventures of super mario bros 3", "Super Mario"],
  ])("knows the family of %j", (title, family) => {
    expect(automaticShowSeries({ title })?.name).toBe(family);
  });

  it.each(["The Hardy Boys", "Mario", "Turtles", ""])("leaves %j on its own", (title) => {
    expect(automaticShowSeries({ title })).toBeNull();
  });
});

describe("effectiveSeries for TV shows", () => {
  it("counts a show outside the listed families as a series of its own title", () => {
    expect(effectiveSeries(show("The Office"), null)).toEqual({ name: "The Office", followsMainFilms: false });
  });

  it("follows the user's own series, as typed, or none", () => {
    expect(effectiveSeries(show("Gotham"), "The Batman")).toEqual({ name: "The Batman", followsMainFilms: false });
    expect(effectiveSeries(show("Super Mario World"), "")).toBeNull();
  });
});

describe("sorting TV shows", () => {
  const sortable = (title: string, year: number, seriesOverride: string | null = null) => ({
    id: `${title} ${year}`,
    title,
    releaseDate: new Date(Date.UTC(year, 0)),
    series: effectiveSeries(show(title), seriesOverride),
    seriesPosition: null,
  });
  const sortedIds = (shows: ReturnType<typeof sortable>[]) => sortBySeries(shows).map(({ id }) => id);

  it("puts shows with the same title oldest first", () => {
    const shows = [sortable("The Office", 2005), sortable("Oz", 1997), sortable("The Office", 2001)];

    expect(sortedIds(shows)).toEqual(["The Office 2001", "The Office 2005", "Oz 1997"]);
  });

  it("files a family under its oldest show on the list", () => {
    const shows = [
      sortable("Teenage Mutant Ninja Turtles", 2003),
      sortable("Rise of the Teenage Mutant Ninja Turtles", 2018),
      sortable("Teenage Mutant Ninja Turtles", 1987),
      sortable("Seinfeld", 1989),
    ];

    expect(sortedIds(shows)).toEqual([
      "Seinfeld 1989",
      "Teenage Mutant Ninja Turtles 1987",
      "Teenage Mutant Ninja Turtles 2003",
      "Rise of the Teenage Mutant Ninja Turtles 2018",
    ]);
  });

  it("doesn't group shows that only share a word", () => {
    const shows = [sortable("The Hardy Boys", 1969), sortable("Friends", 1994), sortable("The Boys", 2019)];

    expect(sortedIds(shows)).toEqual(["The Boys 2019", "Friends 1994", "The Hardy Boys 1969"]);
  });
});

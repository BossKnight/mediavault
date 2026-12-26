import { describe, expect, it } from "vitest";
import { effectiveSeries } from "@/lib/movie-series";
import { sortBySeries } from "@/lib/series-order";
import { applySortTitles } from "@/lib/sort-title";

interface Film {
  title: string;
  year: number;
  series?: string;
  sortTitle?: string;
  place?: number;
}

function sortedTitles(films: Film[]) {
  const entries = films.map(({ title, year, series = "", sortTitle = null, place = null }) => ({
    id: title,
    title,
    sortTitle,
    releaseDate: new Date(Date.UTC(year, 0)),
    series: effectiveSeries({ mediaType: "MOVIE", title, externalId: title, seriesName: series }, null),
    seriesPosition: place,
  }));
  return sortBySeries(applySortTitles(entries)).map(({ id }) => id);
}

const STAR_WARS: Film[] = [
  { title: "Star Wars", year: 1977, series: "Star Wars" },
  { title: "The Empire Strikes Back", year: 1980, series: "Star Wars" },
  { title: "Star Wars: Episode I - The Phantom Menace", year: 1999, series: "Star Wars" },
];

describe("sort titles", () => {
  it("leave every automatic order alone while blank", () => {
    expect(sortedTitles(STAR_WARS)).toEqual([
      "Star Wars: Episode I - The Phantom Menace",
      "Star Wars",
      "The Empire Strikes Back",
    ]);
  });

  it("file one title next to another", () => {
    const order = sortedTitles([
      { title: "10 Cloverfield Lane", year: 2016, sortTitle: "Cloverfield 2" },
      { title: "Clue", year: 1985 },
      { title: "Cloverfield", year: 2008 },
    ]);

    expect(order).toEqual(["Cloverfield", "10 Cloverfield Lane", "Clue"]);
  });

  it("number a series, with a decimal going in between and higher numbers last", () => {
    const [first, second, third] = STAR_WARS;
    const order = sortedTitles([
      { ...first!, sortTitle: "Star Wars 4" },
      { ...second!, sortTitle: "Star Wars 10" },
      { ...third!, sortTitle: "Star Wars 1" },
      { title: "Rogue One: A Star Wars Story", year: 2016, sortTitle: "Star Wars 3.5" },
    ]);

    expect(order).toEqual([
      "Star Wars: Episode I - The Phantom Menace",
      "Rogue One: A Star Wars Story",
      "Star Wars",
      "The Empire Strikes Back",
    ]);
  });

  it("win over the title's series and its place there", () => {
    const order = sortedTitles([
      { title: "Alien", year: 1979, series: "Alien" },
      { title: "Aliens", year: 1986, series: "Alien", place: 1, sortTitle: "Zulu" },
      { title: "Memento", year: 2000 },
    ]);

    expect(order).toEqual(["Alien", "Memento", "Aliens"]);
  });
});

import { describe, expect, it } from "vitest";
import { sortBySeries, type SeriesSortable } from "@/lib/series-order";

function film(title: string, year: number | null, series?: string, fields: Partial<SeriesSortable> = {}): SeriesSortable {
  return {
    id: title,
    title,
    releaseDate: year ? new Date(Date.UTC(year, 0)) : null,
    series: series ? { name: series, followsMainFilms: false } : null,
    seriesPosition: null,
    ...fields,
  };
}
const spinOff = (title: string, year: number, name: string) =>
  film(title, year, undefined, { series: { name, followsMainFilms: true } });
const sortedTitles = (films: SeriesSortable[]) => sortBySeries(films).map(({ title }) => title);

describe("sortBySeries", () => {
  it("keeps each series together in release order, with spin-offs last", () => {
    const films = [
      film("10 Cloverfield Lane", 2016, "Cloverfield"),
      film("Aladdin", 1992),
      film("Alien Resurrection", 1997, "Alien"),
      film("Aliens", 1986, "Alien"),
      spinOff("Aliens vs Predator: Requiem", 2007, "Alien"),
      film("Alien³", 1992, "Alien"),
      film("Alien: Romulus", 2024, "Alien"),
      film("Alien", 1979, "Alien"),
      film("American Psycho", 2000),
      film("American Reunion", 2012, "American Pie"),
      film("American Wedding", 2003, "American Pie"),
      spinOff("American Pie Presents: Band Camp", 2005, "American Pie"),
      film("American Pie", 1999, "American Pie"),
      film("Cloverfield", 2008, "Cloverfield"),
      film("The Amityville Horror", 2005),
    ];

    expect(sortedTitles(films)).toEqual([
      "Aladdin",
      "Alien",
      "Aliens",
      "Alien³",
      "Alien Resurrection",
      "Alien: Romulus",
      "Aliens vs Predator: Requiem",
      "American Pie",
      "American Wedding",
      "American Reunion",
      "American Pie Presents: Band Camp",
      "American Psycho",
      "The Amityville Horror",
      "Cloverfield",
      "10 Cloverfield Lane",
    ]);
  });

  it("leaves a film alone from its series at its own title", () => {
    const films = [film("Cloudy", 2009), film("10 Cloverfield Lane", 2016, "Cloverfield")];

    expect(sortedTitles(films)).toEqual(["10 Cloverfield Lane", "Cloudy"]);
  });

  it("puts a film at the place the user chose, and one past the end last", () => {
    const films = [
      film("One", 2001, "Saga"),
      film("Two", 2002, "Saga"),
      film("Prequel", 2010, "saga", { seriesPosition: 1 }),
      film("Epilogue", 1990, "Saga", { seriesPosition: 99 }),
    ];

    expect(sortedTitles(films)).toEqual(["Prequel", "One", "Two", "Epilogue"]);
  });

  it("puts a film with no release date after the dated ones", () => {
    const films = [film("Announced", null, "Saga"), film("Zero", 2001, "Saga")];

    expect(sortedTitles(films)).toEqual(["Zero", "Announced"]);
  });

  it("doesn't split a series around another film with its first title", () => {
    const films = [
      film("Batman", 1966, undefined, { id: "b" }),
      film("Batman", 1989, "Batman", { id: "c" }),
      film("Batman Returns", 1992, "Batman", { id: "a" }),
    ];

    expect(sortBySeries(films).map(({ id }) => id)).toEqual(["b", "c", "a"]);
  });

  it("returns nothing for an empty list", () => {
    expect(sortBySeries([])).toEqual([]);
  });
});

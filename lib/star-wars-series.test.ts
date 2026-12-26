import { describe, expect, it } from "vitest";
import { automaticSeries, effectiveSeries } from "@/lib/movie-series";
import { sortBySeries } from "@/lib/series-order";

type Film = [title: string, year: number, seriesName?: string, place?: number];

const movie = (title: string, seriesName: string) => ({
  mediaType: "MOVIE" as const,
  title,
  externalId: title,
  seriesName,
});

function sortedFilms(films: Film[]) {
  const entries = films.map(([title, year, seriesName = "Star Wars", place]) => ({
    id: title,
    title,
    releaseDate: new Date(Date.UTC(year, 0)),
    series: effectiveSeries(movie(title, seriesName), null),
    seriesPosition: place ?? null,
  }));
  return sortBySeries(entries).map(({ title }) => title);
}

describe("Star Wars order", () => {
  it("follows the episode numbers, with spin-offs last", () => {
    const films: Film[] = [
      ["Star Trek", 2009, "Star Trek"],
      ["Star Wars", 1977],
      ["The Empire Strikes Back", 1980],
      ["Return of the Jedi", 1983],
      ["Star Wars: Episode I - The Phantom Menace", 1999],
      ["Star Wars: Episode II - Attack of the Clones", 2002],
      ["Star Wars: Episode III - Revenge of the Sith", 2005],
      ["Star Wars: The Force Awakens", 2015],
      ["Rogue One: A Star Wars Story", 2016, ""],
      ["Star Wars: The Last Jedi", 2017],
      ["Solo: A Star Wars Story", 2018, ""],
      ["Star Wars: The Rise of Skywalker", 2019],
      ["Starship Troopers", 1997, "Starship Troopers"],
    ];

    expect(sortedFilms(films)).toEqual([
      "Star Trek",
      "Star Wars: Episode I - The Phantom Menace",
      "Star Wars: Episode II - Attack of the Clones",
      "Star Wars: Episode III - Revenge of the Sith",
      "Star Wars",
      "The Empire Strikes Back",
      "Return of the Jedi",
      "Star Wars: The Force Awakens",
      "Star Wars: The Last Jedi",
      "Star Wars: The Rise of Skywalker",
      "Rogue One: A Star Wars Story",
      "Solo: A Star Wars Story",
      "Starship Troopers",
    ]);
  });

  it("puts a later film of the collection after the numbered ones", () => {
    expect(sortedFilms([["Star Wars: Untitled", 2030], ["Star Wars: The Rise of Skywalker", 2019]])).toEqual([
      "Star Wars: The Rise of Skywalker",
      "Star Wars: Untitled",
    ]);
  });

  it("keeps a place chosen by hand", () => {
    expect(sortedFilms([["Star Wars", 1977, "Star Wars", 1], ["Star Wars: Episode I - The Phantom Menace", 1999]])).toEqual([
      "Star Wars",
      "Star Wars: Episode I - The Phantom Menace",
    ]);
  });

  it("leaves other films and media types alone", () => {
    expect(automaticSeries(movie("The Last Jedi Knight", ""))).toBeNull();
    expect(automaticSeries({ ...movie("Star Wars", "Star Wars"), mediaType: "GAME" })).toEqual({
      name: "Star Wars",
      followsMainFilms: false,
    });
  });
});

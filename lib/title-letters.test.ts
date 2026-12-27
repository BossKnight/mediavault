import { describe, expect, it } from "vitest";
import type { SeriesSortable } from "@/lib/series-order";
import { titleLetter } from "@/lib/title-letter";
import { findLetterStarts } from "@/lib/title-letters";

function film(title: string, year: number, series?: string, sortTitle: string | null = null): SeriesSortable & { sortTitle: string | null } {
  return {
    id: title,
    title,
    sortTitle,
    releaseDate: new Date(Date.UTC(year, 0)),
    series: series ? { name: series, followsMainFilms: false } : null,
    seriesPosition: null,
  };
}

describe("titleLetter", () => {
  it.each([
    ["The Matrix", "M"],
    ["Éclair", "E"],
    ["'burbs", "B"],
    ["300", "#"],
    ["千と千尋", "#"],
    ["", "#"],
  ])("files %s under %s", (title, letter) => {
    expect(titleLetter(title)).toBe(letter);
  });
});

describe("findLetterStarts", () => {
  it("counts a series once, at the place of its first film", () => {
    const films = [
      film("Zodiac", 2007),
      film("Dr. No", 1962, "James Bond"),
      film("Thunderball", 1965, "James Bond"),
      film("Heat", 1995),
      film("Titanic", 1997),
    ];

    const starts = findLetterStarts(films);

    // Dr. No, Thunderball, Heat, Titanic, Zodiac
    expect(starts).toEqual([
      { letter: "D", start: 0 },
      { letter: "H", start: 2 },
      { letter: "T", start: 3 },
      { letter: "Z", start: 4 },
    ]);
  });

  it("goes by a title's own sort title", () => {
    expect(findLetterStarts([film("Se7en", 1995, undefined, "Fincher 2"), film("Gone Girl", 2014)])).toEqual([
      { letter: "F", start: 0 },
      { letter: "G", start: 1 },
    ]);
  });

  it("has no letters for an empty list", () => {
    expect(findLetterStarts([])).toEqual([]);
  });
});

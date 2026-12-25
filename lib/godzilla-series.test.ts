import { describe, expect, it } from "vitest";
import { automaticSeries, effectiveSeries } from "@/lib/movie-series";
import { sortBySeries } from "@/lib/series-order";

type Film = [title: string, year: number, seriesName: string | null, typedSeries?: string, place?: number];

const TMDB_IDS: Record<string, string> = { "Kong: Skull Island": "293167" };

function sortedFilms(films: Film[]) {
  const entries = films.map(([title, year, seriesName, typedSeries = null, place = null]) => {
    const externalId = TMDB_IDS[title] ?? (year === 1998 ? "929" : `${year}`);
    const item = { mediaType: "MOVIE" as const, title, externalId, seriesName };
    return {
      id: externalId,
      title,
      releaseDate: new Date(Date.UTC(year, 0)),
      series: effectiveSeries(item, typedSeries),
      seriesPosition: place,
    };
  });
  return sortBySeries(entries).map(({ title, releaseDate }) => `${title} (${releaseDate.getUTCFullYear()})`);
}

describe("Godzilla order", () => {
  it("runs through the Japanese eras, then the American films", () => {
    const films: Film[] = [
      ["Godzilla", 2014, "Godzilla"],
      ["Godzilla", 1998, ""],
      ["Godzilla Minus One", 2023, "Godzilla Minus"],
      ["Godzilla vs. Kong", 2021, "Godzilla (American)"],
      ["Godzilla, King of the Monsters!", 1956, "Godzilla (American)"],
      ["Godzilla: Planet of the Monsters", 2017, "Godzilla (Anime)"],
      ["Shin Godzilla", 2016, ""],
      ["Godzilla 2000: Millennium", 1999, "Godzilla (Millennium)"],
      ["Godzilla vs. Biollante", 1989, "Godzilla (Heisei)"],
      ["The Return of Godzilla", 1984, "Godzilla (Heisei)"],
      ["Destroy All Monsters", 1968, "Godzilla (Showa)"],
      ["Godzilla", 1954, "Godzilla (Showa)"],
    ];

    expect(sortedFilms(films)).toEqual([
      "Godzilla (1954)",
      "Destroy All Monsters (1968)",
      "The Return of Godzilla (1984)",
      "Godzilla vs. Biollante (1989)",
      "Godzilla 2000: Millennium (1999)",
      "Shin Godzilla (2016)",
      "Godzilla: Planet of the Monsters (2017)",
      "Godzilla Minus One (2023)",
      "Godzilla, King of the Monsters! (1956)",
      "Godzilla (1998)",
      "Godzilla (2014)",
      "Godzilla vs. Kong (2021)",
    ]);
  });

  it("reads an era or region typed by hand as part of the same series", () => {
    const films: Film[] = [
      ["Godzilla", 2014, "Godzilla", "Godzilla (US)"],
      ["Godzilla", 1998, "", "Godzilla (US)"],
      ["Godzilla Minus One", 2023, "Godzilla Minus", "Godzilla (Reiwa)"],
      ["Shin Godzilla", 2016, "", "Godzilla (Reiwa)"],
      ["Godzilla", 1954, "Godzilla (Showa)"],
    ];

    expect(sortedFilms(films)).toEqual([
      "Godzilla (1954)",
      "Shin Godzilla (2016)",
      "Godzilla Minus One (2023)",
      "Godzilla (1998)",
      "Godzilla (2014)",
    ]);
  });

  it("keeps a place chosen by hand", () => {
    const films: Film[] = [
      ["Godzilla", 1954, "Godzilla (Showa)"],
      ["Godzilla vs. Biollante", 1989, "Godzilla (Heisei)"],
      ["Godzilla", 2014, "Godzilla", undefined, 1],
    ];

    expect(sortedFilms(films)[0]).toBe("Godzilla (2014)");
  });

  it("puts Kong: Skull Island among the American films", () => {
    const films: Film[] = [
      ["Godzilla vs. Kong", 2021, "Godzilla (American)"],
      ["Kong: Skull Island", 2017, ""],
      ["Godzilla", 2014, "Godzilla"],
      ["Godzilla Minus One", 2023, "Godzilla Minus"],
    ];

    expect(sortedFilms(films)).toEqual([
      "Godzilla Minus One (2023)",
      "Godzilla (2014)",
      "Kong: Skull Island (2017)",
      "Godzilla vs. Kong (2021)",
    ]);
  });

  it("leaves out films TMDB and the title don't tie to Godzilla", () => {
    const seriesOf = (title: string, seriesName: string) =>
      automaticSeries({ mediaType: "MOVIE", title, externalId: "1", seriesName });

    expect(seriesOf("King Kong", "")).toBeNull();
    expect(seriesOf("The Host", "")).toBeNull();
  });
});

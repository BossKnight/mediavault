import { describe, expect, it } from "vitest";
import { effectiveSeries } from "@/lib/movie-series";
import { sortBySeries } from "@/lib/series-order";

interface Film {
  title: string;
  year: number;
  collection?: string;
  place?: number;
  externalId?: string;
}

function sortedFilms(films: Film[]) {
  const entries = films.map(({ title, year, collection = "", place, externalId }) => {
    const id = externalId ?? `${title} ${year}`;
    const item = { mediaType: "MOVIE" as const, title, externalId: id, seriesName: collection };
    return {
      id,
      title,
      releaseDate: new Date(Date.UTC(year, 0)),
      series: effectiveSeries(item, null),
      seriesPosition: place ?? null,
    };
  });
  return sortBySeries(entries).map(({ title, releaseDate }) => `${title} (${releaseDate.getUTCFullYear()})`);
}

describe("remakes and reboots", () => {
  it("go after every original film, in release order", () => {
    const films: Film[] = [
      { title: "Evil Dead", year: 2013, collection: "Evil Dead (Reboot)" },
      { title: "Evil Dead Rise", year: 2023, collection: "Evil Dead (Reboot)" },
      { title: "Army of Darkness", year: 1992, collection: "Evil Dead" },
      { title: "Evil Dead II", year: 1987, collection: "Evil Dead" },
      { title: "The Evil Dead", year: 1983, collection: "Evil Dead" },
    ];

    expect(sortedFilms(films)).toEqual([
      "The Evil Dead (1983)",
      "Evil Dead II (1987)",
      "Army of Darkness (1992)",
      "Evil Dead (2013)",
      "Evil Dead Rise (2023)",
    ]);
  });

  it("follow a later sequel to the original too", () => {
    const films: Film[] = [
      { title: "Saga", year: 2009, collection: "Saga (Reboot)" },
      { title: "Saga 3", year: 2020, collection: "Saga" },
    ];

    expect(sortedFilms(films)).toEqual(["Saga 3 (2020)", "Saga (2009)"]);
  });

  it("follow an original with no series of its own", () => {
    const films: Film[] = [
      { title: "Freaky Friday", year: 2003, collection: "Freaky Friday" },
      { title: "Freakier Friday", year: 2025, collection: "Freaky Friday" },
      { title: "Freaky Friday", year: 1976 },
      { title: "That Darn Cat", year: 1997 },
      { title: "That Darn Cat!", year: 1965 },
    ];

    expect(sortedFilms(films)).toEqual([
      "Freaky Friday (1976)",
      "Freaky Friday (2003)",
      "Freakier Friday (2025)",
      "That Darn Cat! (1965)",
      "That Darn Cat (1997)",
    ]);
  });

  it("keep each version of a series together", () => {
    const films: Film[] = [
      { title: "The Amazing Spider-Man", year: 2012, collection: "The Amazing Spider-Man" },
      { title: "Spider-Man: Homecoming", year: 2017, collection: "Spider-Man (MCU)" },
      { title: "Spider-Man", year: 2002, collection: "Spider-Man" },
      { title: "The Batman", year: 2022, collection: "The Batman" },
      { title: "Batman Begins", year: 2005, collection: "The Dark Knight" },
      { title: "Batman", year: 1989, collection: "Batman" },
    ];

    expect(sortedFilms(films)).toEqual([
      "Batman (1989)",
      "Batman Begins (2005)",
      "The Batman (2022)",
      "Spider-Man (2002)",
      "The Amazing Spider-Man (2012)",
      "Spider-Man: Homecoming (2017)",
    ]);
  });

  it("find an original with a different title from the exceptions", () => {
    const films: Film[] = [
      { title: "Homeward Bound: The Incredible Journey", year: 1993, collection: "Homeward Bound" },
      { title: "The Incredible Journey", year: 1963 },
      { title: "Pokémon the Movie: Mewtwo Strikes Back - Evolution", year: 2019, externalId: "571891" },
      { title: "Pokémon: The First Movie", year: 1998, collection: "Pokémon" },
    ];

    expect(sortedFilms(films)).toEqual([
      "The Incredible Journey (1963)",
      "Homeward Bound: The Incredible Journey (1993)",
      "Pokémon: The First Movie (1998)",
      "Pokémon the Movie: Mewtwo Strikes Back - Evolution (2019)",
    ]);
  });

  it("stay where the user put them", () => {
    const films: Film[] = [
      { title: "Evil Dead", year: 2013, collection: "Evil Dead (Reboot)", place: 1 },
      { title: "The Evil Dead", year: 1983, collection: "Evil Dead" },
    ];

    expect(sortedFilms(films)).toEqual(["Evil Dead (2013)", "The Evil Dead (1983)"]);
  });
});

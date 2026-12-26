import { describe, expect, it } from "vitest";
import { automaticSeries, effectiveSeries } from "@/lib/movie-series";
import { sortBySeries } from "@/lib/series-order";

interface Game {
  title: string;
  year: number | null;
  original?: number;
  series?: string | null;
  typed?: string;
  place?: number;
}

const january = (year: number) => new Date(Date.UTC(year, 0));

function sortedGames(games: Game[]) {
  const entries = games.map(({ title, year, original, series = "", typed, place }) => ({
    id: title,
    title,
    releaseDate: year === null ? null : january(year),
    originalReleaseDate: original === undefined ? null : january(original),
    series: effectiveSeries({ mediaType: "GAME", title, externalId: title, seriesName: series }, typed ?? null),
    seriesPosition: place ?? null,
  }));
  return sortBySeries(entries).map(({ title }) => title);
}

describe("games", () => {
  it("sort by release within a series, filed under its first game", () => {
    const order = sortedGames([
      { title: "Halo 2", year: 2004, series: "Halo" },
      { title: "Harvest Moon 64 (1999)", year: 1999, series: "Harvest Moon" },
      { title: "Halo: Combat Evolved", year: 2001, series: "Halo" },
      { title: "Grandia", year: 1997, series: "Grandia" },
    ]);

    expect(order).toEqual(["Grandia", "Halo: Combat Evolved", "Halo 2", "Harvest Moon 64 (1999)"]);
  });

  it("go by when they first came out, with the original ahead of its remaster", () => {
    const order = sortedGames([
      { title: "Dragon Quest VIII", year: 2004, series: "Dragon Quest" },
      { title: "Dragon Quest VIII 3DS", year: 2015, original: 2004, series: "Dragon Quest" },
      { title: "Dragon Quest II", year: 2019, original: 1987, series: "Dragon Quest" },
      { title: "Dragon Quest", year: 2014, original: 1986, series: "Dragon Quest" },
    ]);

    expect(order).toEqual(["Dragon Quest", "Dragon Quest II", "Dragon Quest VIII", "Dragon Quest VIII 3DS"]);
  });

  it("list Forza Horizon after every Forza Motorsport, even a newer one", () => {
    const order = sortedGames([
      { title: "Forza Horizon 5", year: 2021, series: "Forza Horizon" },
      { title: "Forza Motorsport", year: 2023 },
      { title: "Forza Horizon 3: Ultimate Edition", year: 2016 },
      { title: "Fortnite", year: 2017 },
      { title: "Forza Horizon", year: 2012, typed: "Forza Horizon" },
      { title: "Forza Motorsport (2005)", year: 2005, series: "Forza Motorsport" },
      { title: "Fossil Fighters", year: 2008 },
    ]);

    expect(order).toEqual([
      "Fortnite",
      "Forza Motorsport (2005)",
      "Forza Motorsport",
      "Forza Horizon",
      "Forza Horizon 3: Ultimate Edition",
      "Forza Horizon 5",
      "Fossil Fighters",
    ]);
  });

  it("list Dragon Quest Builders and Heroes after the main Dragon Quest games", () => {
    const order = sortedGames([
      { title: "DRAGON QUEST BUILDERS", year: 2016, series: "Dragon Quest Builders" },
      { title: "DRAGON QUEST HEROES", year: 2015, series: "Dragon Quest Heroes" },
      { title: "DRAGON QUEST XI S", year: 2019, original: 2017, series: "Dragon Quest" },
      { title: "Dragon Quest VIII", year: 2004, series: "Dragon Quest" },
    ]);

    expect(order).toEqual(["Dragon Quest VIII", "DRAGON QUEST XI S", "DRAGON QUEST HEROES", "DRAGON QUEST BUILDERS"]);
  });

  it("keep a spin-off line apart when its main series isn't listed for it", () => {
    const order = sortedGames([
      { title: "Super Mario Bros.", year: 1985, series: "Super Mario" },
      { title: "Mario Kart 8", year: 2014, series: "Mario Kart" },
    ]);

    expect(order).toEqual(["Mario Kart 8", "Super Mario Bros."]);
  });

  it("list remakes after every original, and unknown dates last among those", () => {
    const order = sortedGames([
      { title: "Resident Evil 2", year: 2019, series: "Resident Evil (Remake)" },
      { title: "Resident Evil (2002)", year: 2002, series: "Resident Evil (Remake)" },
      { title: "Resident Evil X", year: null, series: "Resident Evil" },
      { title: "Resident Evil 7", year: 2017, series: "Resident Evil" },
      { title: "Resident Evil", year: 1996, series: "Resident Evil" },
    ]);

    expect(order).toEqual(["Resident Evil", "Resident Evil 7", "Resident Evil X", "Resident Evil (2002)", "Resident Evil 2"]);
  });

  it("meet by title without a series, whatever year RAWG adds", () => {
    const order = sortedGames([
      { title: "Shadow of the Colossus  (2018)", year: 2018 },
      { title: "Shadow Man", year: 1999, series: null },
      { title: "Shadow of the Colossus", year: 2005 },
    ]);

    expect(order).toEqual(["Shadow Man", "Shadow of the Colossus", "Shadow of the Colossus  (2018)"]);
  });

  it("follow a series and place typed by hand", () => {
    const order = sortedGames([
      { title: "Mother", year: 1989, series: "EarthBound" },
      { title: "Mother 2", year: 1994, series: "EarthBound" },
      { title: "Cadence", year: 2019, typed: "Earthbound", place: 1 },
      { title: "Mother 9", year: 1990, series: "EarthBound", typed: "" },
    ]);

    expect(order).toEqual(["Cadence", "Mother", "Mother 2", "Mother 9"]);
  });

  it("aren't affected by the exceptions for movies", () => {
    const game = { mediaType: "GAME" as const, title: "Prometheus", externalId: "7191", seriesName: "Prometheus" };

    expect(automaticSeries(game)?.name).toBe("Prometheus");
  });
});

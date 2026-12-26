import { describe, expect, it } from "vitest";
import { readScreenDetails } from "./tmdb-screen";
import type { TmdbDetails } from "./types";

const movie = (details: Partial<TmdbDetails>) => readScreenDetails({ id: 1, ...details }, "MOVIE");
const show = (details: Partial<TmdbDetails>) => readScreenDetails({ id: 1, ...details }, "TV");
const names = (...all: string[]) => all.map((name) => ({ name }));

describe("readScreenDetails", () => {
  it("reads a movie's details", () => {
    const details = movie({
      title: "Spirited Away",
      original_title: "千と千尋の神隠し",
      original_language: "ja",
      runtime: 125,
      tagline: " ",
      backdrop_path: "/bath.jpg",
      production_companies: names("Studio Ghibli"),
      production_countries: names("Japan"),
      external_ids: { tvdb_id: null, wikidata_id: "Q155653" },
      status: "Released",
    });

    expect(details).toEqual({
      runtimeMinutes: 125,
      studios: ["Studio Ghibli"],
      countries: ["Japan"],
      language: "ja",
      certification: null,
      originalTitle: "千と千尋の神隠し",
      tagline: null,
      backdropUrl: "https://image.tmdb.org/t/p/w1280/bath.jpg",
      tvdbId: null,
      wikidataId: "Q155653",
      showStatus: null,
    });
  });

  it("prefers the US rating from theaters to one from another release or country", () => {
    const results = [
      { iso_3166_1: "GB", release_dates: [{ certification: "15", type: 3 }] },
      { iso_3166_1: "US", release_dates: [{ certification: "", type: 1 }, { certification: "NC-17", type: 5 }, { certification: "R", type: 3 }] },
    ];

    expect(movie({ release_dates: { results } }).certification).toBe("R");
    expect(movie({ release_dates: { results: results.slice(0, 1) } }).certification).toBeNull();
  });

  it("reads a show's network, rating and status", () => {
    const details = show({
      networks: names("Discovery"),
      production_companies: names("Pilgrim Films"),
      content_ratings: { results: [{ iso_3166_1: "US", rating: "TV-PG" }] },
      status: "Canceled",
    });

    expect(details).toMatchObject({ studios: ["Discovery"], certification: "TV-PG", showStatus: "Ended" });
  });

  it("leaves the status out when it doesn't say whether more is coming", () => {
    expect(show({ status: "Returning Series" }).showStatus).toBe("Returning");
    expect(show({ status: "In Production" }).showStatus).toBeNull();
  });

  it("takes the middle episode length of season 1 when the show has none", () => {
    const episodes = [{ runtime: 90 }, { runtime: 44 }, { runtime: null }, { runtime: 43 }];

    expect(show({ episode_run_time: [], "season/1": { episodes } }).runtimeMinutes).toBe(44);
    expect(show({ episode_run_time: [45], "season/1": { episodes } }).runtimeMinutes).toBe(45);
    expect(show({}).runtimeMinutes).toBeNull();
  });
});

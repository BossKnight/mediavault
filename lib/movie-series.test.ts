import { describe, expect, it } from "vitest";
import { automaticSeries, collectionSeriesName, effectiveSeries } from "@/lib/movie-series";

const movie = (seriesName: string | null, externalId = "1") => ({
  mediaType: "MOVIE" as const,
  title: "Example",
  externalId,
  seriesName,
});

describe("collectionSeriesName", () => {
  it.each([
    ["Alien Collection", "Alien"],
    ["American Pie (Spin-off) Collection", "American Pie (Spin-off)"],
    ["The Collection Collection", "The Collection"],
    [null, ""],
    [undefined, ""],
  ])("reads %j as %j", (collectionName, expected) => {
    expect(collectionSeriesName(collectionName)).toBe(expected);
  });
});

describe("automaticSeries", () => {
  it.each([
    ["Alien", { name: "Alien", followsMainFilms: false }],
    ["American Pie (Spin-off)", { name: "American Pie", followsMainFilms: true }],
    ["AVP", { name: "Alien", followsMainFilms: true }],
    ["Alien: Romulus", { name: "Alien", followsMainFilms: false }],
    ["Evil Dead (Reboot)", { name: "Evil Dead", followsMainFilms: false, version: "evil dead (reboot)", isRemake: true }],
    [
      "The Mummy (Universal)",
      { name: "The Mummy", followsMainFilms: false, version: "the mummy (universal)", isRemake: false },
    ],
    ["", null],
    [null, null],
  ])("reads the collection %j as %j", (seriesName, expected) => {
    expect(automaticSeries(movie(seriesName))).toEqual(expected);
  });

  it("knows the Cloverfield films, which TMDB has no collection for", () => {
    expect(automaticSeries(movie("", "333371"))).toEqual({ name: "Cloverfield", followsMainFilms: false });
  });

  it("leaves other media types out, even with the same id", () => {
    expect(automaticSeries({ ...movie("", "333371"), mediaType: "TV" })).toBeNull();
  });
});

describe("effectiveSeries", () => {
  it("follows the automatic series, the user's own, or none", () => {
    expect(effectiveSeries(movie("Alien"), null)?.name).toBe("Alien");
    expect(effectiveSeries(movie("Alien"), "Predator")).toEqual({ name: "Predator", followsMainFilms: false });
    expect(effectiveSeries(movie("Alien"), "")).toBeNull();
  });

  it("reads a typed (Reboot) or (Remake) as one", () => {
    expect(effectiveSeries(movie(""), "Leprechaun (Reboot)")).toMatchObject({ name: "Leprechaun", isRemake: true });
    expect(effectiveSeries(movie(""), "Leprechaun (remake)")).toMatchObject({ name: "Leprechaun", isRemake: true });
  });

  it("counts a movie without a series as one of its own title", () => {
    expect(effectiveSeries(movie(""), null)).toMatchObject({ name: "Example", version: "film 1" });
    expect(effectiveSeries({ ...movie(""), mediaType: "COMIC" }, null)).toBeNull();
  });
});

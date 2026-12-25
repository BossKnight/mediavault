import { describe, expect, it } from "vitest";
import { automaticSeries, collectionSeriesName, effectiveSeries } from "@/lib/movie-series";

const movie = (seriesName: string | null, externalId = "1") => ({ mediaType: "MOVIE" as const, externalId, seriesName });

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
    ["Alien", { name: "Alien", isSpinOff: false }],
    ["American Pie (Spin-off)", { name: "American Pie", isSpinOff: true }],
    ["AVP", { name: "Alien", isSpinOff: true }],
    ["Alien: Romulus", { name: "Alien", isSpinOff: false }],
    ["", null],
    [null, null],
  ])("reads the collection %j as %j", (seriesName, expected) => {
    expect(automaticSeries(movie(seriesName))).toEqual(expected);
  });

  it("knows the Cloverfield films, which TMDB has no collection for", () => {
    expect(automaticSeries(movie("", "333371"))).toEqual({ name: "Cloverfield", isSpinOff: false });
  });

  it("leaves other media types out, even with the same id", () => {
    expect(automaticSeries({ ...movie("", "333371"), mediaType: "TV" })).toBeNull();
  });
});

describe("effectiveSeries", () => {
  it("follows the automatic series, the user's own, or none", () => {
    expect(effectiveSeries(movie("Alien"), null)?.name).toBe("Alien");
    expect(effectiveSeries(movie("Alien"), "Predator")).toEqual({ name: "Predator", isSpinOff: false });
    expect(effectiveSeries(movie("Alien"), "")).toBeNull();
  });
});

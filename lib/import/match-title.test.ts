import { describe, expect, it } from "vitest";
import type { UnifiedSearchResult } from "@/types/media";
import { matchTitle } from "./match-title";
import type { ImportRow } from "./parse-list";

const row = (title: string, fields: Partial<ImportRow> = {}): ImportRow => ({
  line: 1,
  title,
  mediaType: "MOVIE",
  year: null,
  copies: [],
  isUnsure: false,
  ...fields,
});

const found = (title: string, year: number, availablePlatforms?: string[]): UnifiedSearchResult => ({
  source: "TMDB",
  externalId: `${title}-${year}`,
  mediaType: "MOVIE",
  title,
  releaseDate: `${year}-06-01`,
  coverUrl: null,
  overview: null,
  genres: [],
  creator: null,
  availablePlatforms,
});

const onPlatform = (format: string) => ({ copies: [{ format, edition: null, seasons: [], completeSeries: false }] });

describe("matchTitle", () => {
  it.each([
    ["AMELIE", "Amélie"],
    ["Matrix, The", "The Matrix"],
    ["Fast and Furious", "Fast & Furious"],
    ["Spider Man", "Spider-Man"],
    ["Oceans Eleven", "Ocean's Eleven"],
  ])("is certain that %s is %s", (written, title) => {
    const match = matchTitle(row(written), [found("Something Else", 1990), found(title, 2001)]);

    expect(match).toMatchObject({ isCertain: true, result: { title } });
  });

  it("isn't certain which film it is when a remake shares the title", () => {
    const films = [found("The Thing", 1982), found("The Thing", 2011)];

    expect(matchTitle(row("The Thing"), films)).toMatchObject({ isCertain: false, result: { releaseDate: "1982-06-01" } });
    expect(matchTitle(row("The Thing", { year: 2011 }), films)).toMatchObject({
      isCertain: true,
      result: { releaseDate: "2011-06-01" },
    });
  });

  it.each([
    ["Famicom", "NES"],
    ["Super Famicom", "SNES"],
  ])("finds a %s game under %s, where the catalog lists it", (owned, listed) => {
    const games = [found("Final Fantasy", 1987, [listed]), found("Final Fantasy", 2021, ["PC"])];

    const match = matchTitle(row("Final Fantasy", onPlatform(owned)), games);

    expect(match).toMatchObject({ isCertain: true, result: { releaseDate: "1987-06-01" } });
  });

  it("tells games apart by platform", () => {
    const games = [found("Resident Evil 4", 2023, ["PlayStation 5"]), found("Resident Evil 4", 2005, ["GameCube"])];

    const match = matchTitle(row("Resident Evil 4", onPlatform("GameCube")), games);

    expect(match).toMatchObject({ isCertain: true, result: { releaseDate: "2005-06-01" } });
  });

  it("ignores the year a catalog adds to a title, but not a year that disagrees", () => {
    const games = [found("Deal or No Deal", 2021, ["PC"]), found("Deal or No Deal (2006)", 2006, ["PC", "Wii"])];

    const match = matchTitle(row("Deal or No Deal", { year: 2006, ...onPlatform("Wii") }), games);
    const wrongYear = matchTitle(row("Deal or No Deal", { year: 2012, ...onPlatform("Wii") }), games);

    expect(match).toMatchObject({ isCertain: true, result: { title: "Deal or No Deal (2006)" } });
    expect(wrongYear).toMatchObject({ isCertain: false });
  });

  it("offers the best guess when nothing fits", () => {
    expect(matchTitle(row("Alein"), [found("Alien", 1979)])).toMatchObject({ isCertain: false });
    expect(matchTitle(row("Alien", { year: 1999 }), [found("Alien", 1979)])).toMatchObject({ isCertain: false });
    expect(matchTitle(row("Alien"), [])).toBeNull();
  });

  it("is never certain about a line marked to check", () => {
    expect(matchTitle(row("Alien", { isUnsure: true }), [found("Alien", 1979)])?.isCertain).toBe(false);
  });

  it("is never certain about an adult title", () => {
    const adultFilm = { ...found("Night Lesson", 2005), isAdult: true };

    const match = matchTitle(row("Night Lesson"), [adultFilm]);

    expect(match).toMatchObject({ isCertain: false, result: { title: "Night Lesson" } });
  });
});

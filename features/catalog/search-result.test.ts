import { describe, expect, it } from "vitest";
import { resultMeta } from "@/features/catalog/search-result";
import type { UnifiedSearchResult } from "@/types/media";

const comic: UnifiedSearchResult = {
  source: "VERSEDB",
  externalId: "1",
  mediaType: "COMIC",
  title: "TMNT: The Last Ronin",
  releaseDate: "2022-05-01",
  coverUrl: null,
  overview: null,
  genres: [],
  creator: null,
  comic: { seriesName: "TMNT: The Last Ronin", seriesStartYear: 2022, issueNumber: "1", publisher: "IDW Publishing" },
};

describe("a comic's search result line", () => {
  it.each([
    [true, "2022 · Graphic novel · IDW Publishing"],
    [false, "2022 · 2022 series · IDW Publishing"],
  ])("tells graphic novels from issues (graphic novel: %s)", (isGraphicNovel, expected) => {
    const line = resultMeta({ ...comic, isGraphicNovel });

    expect(line).toBe(expected);
  });
});

describe("an adult title's search result line", () => {
  it("says so", () => {
    const line = resultMeta({ ...comic, mediaType: "TV", comic: undefined, isAdult: true });

    expect(line).toBe("2022 · Adult");
  });
});

describe("a game's search result line", () => {
  const game = { ...comic, mediaType: "GAME" as const, comic: undefined, availablePlatforms: ["Super Famicom", "GBA"] };

  it.each([
    [true, "2022 · Japan · Super Famicom, Game Boy Advance"],
    [undefined, "2022 · Super Famicom, Game Boy Advance"],
  ])("says when it's the Japanese release (%s)", (isJapaneseRelease, expected) => {
    expect(resultMeta({ ...game, isJapaneseRelease })).toBe(expected);
  });
});

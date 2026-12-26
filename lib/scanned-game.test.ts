import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UnifiedSearchResult } from "@/types/media";

const { searchMedia } = vi.hoisted(() => ({ searchMedia: vi.fn() }));
vi.mock("@/lib/external-apis", () => ({ searchMedia }));

import { findScannedGame } from "@/lib/scanned-game";

const game = (title: string, year: number, platform: string): UnifiedSearchResult => ({
  source: "IGDB",
  externalId: `${title} ${year}`,
  mediaType: "GAME",
  title,
  releaseDate: `${year}-06-01`,
  coverUrl: null,
  overview: null,
  genres: [],
  creator: null,
  availablePlatforms: [platform],
});
const original = game("Who Wants to Be a Millionaire", 2015, "PS4");
const firstEdition = game("Who Wants To Be A Millionaire: 1st Edition", 2007, "Wii");
const newEdition = game("Who Wants to Be a Millionaire: New Edition", 2021, "PS5");

let resultsByTitle: Record<string, UnifiedSearchResult[]>;
const searchedTitles = () => searchMedia.mock.calls.map(([title]) => title);

beforeEach(() => {
  searchMedia.mockReset().mockImplementation(async (title: string) => resultsByTitle[title] ?? [original, firstEdition]);
  resultsByTitle = { "Who Wants to be a Millionaire?: New Edition": [newEdition, original, firstEdition] };
});

describe("findScannedGame", () => {
  it("is certain once the known company name is gone", async () => {
    const found = await findScannedGame("Who Wants to be a Millionaire?: New Edition Maximum Games PlayStation 5 85002");

    expect(found.results[0]).toBe(newEdition);
    expect(found.game).toEqual({ title: "Who Wants to be a Millionaire?: New Edition", platform: "PS5", isCertain: true });
    expect(searchMedia).toHaveBeenCalledTimes(1);
  });

  it("drops words from the end until a title fits, and leaves the choice to the user", async () => {
    const found = await findScannedGame("Who Wants to be a Millionaire?: New Edition Acme Trivia - PlayStation 5");

    expect(found.results).toEqual([newEdition, original, firstEdition]);
    expect(found.game).toEqual({ title: "Who Wants to be a Millionaire?: New Edition", platform: "PS5", isCertain: false });
    expect(searchedTitles()).toEqual([
      "Who Wants to be a Millionaire?: New Edition Acme Trivia",
      "Who Wants to be a Millionaire?: New Edition Acme",
      "Who Wants to be a Millionaire?: New Edition",
    ]);
  });

  it("keeps what the full name found when a shorter one is another game", async () => {
    const remake = game("Final Fantasy VII Remake", 2020, "PS4");
    const first = game("Final Fantasy", 1987, "NES");
    const tactics = game("Final Fantasy Tactics", 1997, "PS1");
    resultsByTitle = { "Final Fantasy 7 Remake": [remake], "Final Fantasy 7": [remake], "Final Fantasy": [first, tactics] };

    const found = await findScannedGame("Final Fantasy 7 Remake - PlayStation 4");

    expect(found.results).toEqual([first, remake, tactics]);
    expect(found.game.isCertain).toBe(false);
  });

  describe("for a game with a version named after its platform", () => {
    const minecraft = game("Minecraft", 2009, "Wii U");
    const wiiUEdition = game("Minecraft: Wii U Edition", 2015, "Wii U");
    beforeEach(() => {
      resultsByTitle = { Minecraft: [minecraft], "Minecraft Wii U": [wiiUEdition], "Minecraft: Wii U Edition": [wiiUEdition] };
    });

    it("lists that version first when the shop only names the platform", async () => {
      const found = await findScannedGame("Minecraft - Wii U");

      expect(found.results).toEqual([wiiUEdition, minecraft]);
      expect(found.game).toEqual({ title: "Minecraft", platform: "Wii U", isCertain: false });
    });

    it("is certain when the shop names the version", async () => {
      const found = await findScannedGame("Minecraft: Wii U Edition - Nintendo Wii U");

      expect(found.results).toEqual([wiiUEdition]);
      expect(found.game.isCertain).toBe(true);
      expect(searchMedia).toHaveBeenCalledTimes(1);
    });

    it("finds one titled \"for\" its platform, and leaves out other games", async () => {
      const original = game("Super Smash Bros.", 1999, "Wii U");
      const forWiiU = game("Super Smash Bros. for Wii U", 2014, "Wii U");
      resultsByTitle = { "Super Smash Bros.": [original], "Super Smash Bros. Wii U": [game("Smash Wii U Pack", 2015, "Wii U"), forWiiU] };

      expect((await findScannedGame("Super Smash Bros. (Wii U)")).results).toEqual([forWiiU, original]);
    });

    it("stays certain of the plain game when the extra search fails", async () => {
      vi.spyOn(console, "warn").mockImplementationOnce(() => {});
      searchMedia.mockResolvedValueOnce([minecraft]).mockRejectedValueOnce(new Error("down"));

      expect((await findScannedGame("Minecraft - Wii U")).game.isCertain).toBe(true);
    });
  });

  it("gives up after a few tries and keeps the full name", async () => {
    resultsByTitle = {};
    searchMedia.mockResolvedValue([]);

    const found = await findScannedGame("One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve");

    expect(searchMedia).toHaveBeenCalledTimes(5);
    expect(found).toMatchObject({ results: [], game: { title: expect.stringMatching(/Twelve$/), isCertain: false } });
  });

  it("keeps the first results when a retry fails", async () => {
    vi.spyOn(console, "warn").mockImplementationOnce(() => {});
    searchMedia.mockResolvedValueOnce([firstEdition]).mockRejectedValueOnce(new Error("down"));

    expect((await findScannedGame("Millionaire Trivia Acme Corp")).results).toEqual([firstEdition]);
  });
});

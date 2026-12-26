import { describe, expect, it } from "vitest";
import type { CatalogGame } from "@/lib/game-boxes/box-catalog";
import { indexGames, matchGame } from "@/lib/game-boxes/match-game";

const NORTH_AMERICA = ["North America"];
const game = (name: string, fields: Partial<CatalogGame> = {}): CatalogGame => ({
  name,
  otherNames: [],
  platform: "Nintendo 64",
  year: null,
  fronts: [{ url: `https://images.launchbox-app.com/${name}.jpg`, region: "North America" }],
  ...fields,
});
const find = (title: string, games: CatalogGame[], fields: { year?: number; regions?: string[] } = {}) =>
  matchGame(indexGames(games), { titles: [title], year: null, regions: NORTH_AMERICA, ...fields })?.name;

describe("matchGame", () => {
  it.each([
    ["Pokemon Stadium", "Pokémon Stadium"],
    ["Final Fantasy VII", "Final Fantasy 7"],
    ["Resident Evil 4 (2005)", "Resident Evil 4"],
    ["Maniac Mansion", "Maniac Mansion (US Version)"],
  ])("finds %s listed as %s", (title, listed) => {
    expect(find(title, [game("Something Else"), game(listed)])).toBe(listed);
  });

  it("prefers a game's own name over another's nickname", () => {
    const games = [game("Hack of Mother", { otherNames: ["Mother"] }), game("Mother")];

    expect(find("Mother", games)).toBe("Mother");
  });

  it("finds a Japanese title under the name it had elsewhere", () => {
    const earthbound = game("EarthBound", { otherNames: ["Mother 2: Gyiyg no Gyakushuu"], year: 1994 });

    expect(find("Mother 2", [earthbound], { year: 1994, regions: ["Japan"] })).toBe("EarthBound");
  });

  it("tells games with one name apart by their box, then by year", () => {
    const abroad = game("Spawn", { year: 1997, fronts: [{ url: "x", region: "Europe" }] });
    const early = game("Spawn", { year: 1995 });
    const late = game("Spawn", { year: 1999 });
    const index = indexGames([abroad, early, late]);

    expect(matchGame(index, { titles: ["Spawn"], year: 1999, regions: NORTH_AMERICA })).toBe(late);
  });

  it("finds nothing when a game isn't listed, or several fit equally", () => {
    const games = [game("Tetris: Red Edition"), game("Tetris: Blue Edition")];

    expect(find("Tetris", games)).toBeUndefined();
    expect(find("Halo", games)).toBeUndefined();
    expect(find("Halo", [])).toBeUndefined();
  });
});

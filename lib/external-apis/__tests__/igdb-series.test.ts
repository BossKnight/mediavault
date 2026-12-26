import { describe, expect, it } from "vitest";
import { pickSeries, readGameSeries } from "@/lib/external-apis/igdb-series";

const collection = (name: string) => ({ name });
const released = (year: number) => Date.UTC(year, 0, 1) / 1000;
const FINAL_FANTASY = collection("Final Fantasy");

describe("pickSeries", () => {
  it.each([
    ["Halo: Combat Evolved", ["Halo"], "Halo"],
    ["Zelda II: The Adventure of Link", ["The Legend of Zelda"], "The Legend of Zelda"],
    ["Final Fantasy X", ["Final Fantasy", "Final Fantasy X"], "Final Fantasy"],
    ["Final Fantasy VII Rebirth", ["Compilation of Final Fantasy VII", "Final Fantasy", "Final Fantasy VII Remake"], "Final Fantasy"],
    ["The Legend of Zelda: Ocarina of Time", ["The Legend of Zelda: Ocarina of Time", "The Legend of Zelda"], "The Legend of Zelda"],
    ["Super Mario Bros.", ["Mario Bros.", "Super Mario Bros.", "Super Mario"], "Super Mario"],
    ["Hidden Agenda", ["PlayLink"], ""],
    ["Nobody's Game", [], ""],
  ])("puts %s in its main series", (title, names, expected) => {
    expect(pickSeries(names.map(collection), title)).toBe(expected);
  });

  it.each([
    ["Dragon Quest Builders 2", ["Dragon Quest", "Dragon Quest Builders"], "Dragon Quest Builders"],
    ["Super Mario Kart", ["Mario Kart", "Super Mario"], "Mario Kart"],
    ["Super Mario RPG: Legend of the Seven Stars", ["Super Mario RPG", "Super Mario"], "Super Mario RPG"],
    ["Mega Man X", ["Mega Man", "Mega Man X"], "Mega Man X"],
    ["Hyrule Warriors", ["Dynasty Warriors", "The Legend of Zelda", "Hyrule Warriors"], "Hyrule Warriors"],
  ])("keeps the spin-off line of %s apart", (title, names, expected) => {
    expect(pickSeries(names.map(collection), title)).toBe(expected);
  });
});

describe("readGameSeries", () => {
  const DRAGON_QUEST = [collection("Dragon Quest")];

  it("gives a port the date its original came out", () => {
    const port = {
      game_type: 11,
      first_release_date: released(2005),
      collections: DRAGON_QUEST,
      parent_game: { first_release_date: released(1987) },
    };

    expect(readGameSeries(port, "Dragon Quest II")).toEqual({
      seriesName: "Dragon Quest",
      originalReleaseDate: "1987-01-01",
    });
  });

  it("borrows the original's series when an edition has none", () => {
    const edition = { version_parent: { first_release_date: released(2017), collections: DRAGON_QUEST } };

    expect(readGameSeries(edition, "Dragon Quest XI S")).toEqual({
      seriesName: "Dragon Quest",
      originalReleaseDate: "2017-01-01",
    });
  });

  it("marks a remake, and a new edition of one, with their own dates", () => {
    const remake = { game_type: 8, first_release_date: released(2020), collections: [FINAL_FANTASY], parent_game: { first_release_date: released(1997) } };
    const edition = { game_type: 10, first_release_date: released(2021), collections: [FINAL_FANTASY], parent_game: remake };

    const expected = { seriesName: "Final Fantasy (Remake)", originalReleaseDate: "2020-01-01" };
    expect(readGameSeries(remake, "Final Fantasy VII Remake")).toEqual(expected);
    expect(readGameSeries(edition, "Final Fantasy VII Remake Intergrade")).toEqual(expected);
  });

  it("keeps a bundle's own date, and has nothing for a game IGDB says nothing about", () => {
    const bundle = { game_type: 3, first_release_date: released(2012), parent_game: { first_release_date: released(2005) } };

    expect(readGameSeries(bundle, "God of War Saga").originalReleaseDate).toBe("2012-01-01");
    expect(readGameSeries({}, "Unknown")).toEqual({ seriesName: "", originalReleaseDate: null });
  });

  it("ignores the date and remake label of a version from years after the wanted game", () => {
    const phoneRemake = { game_type: 8, first_release_date: released(2009), collections: DRAGON_QUEST };

    expect(readGameSeries(phoneRemake, "Dragon Quest III (1988)", 1988)).toEqual({
      seriesName: "Dragon Quest",
      originalReleaseDate: null,
    });
    expect(readGameSeries(phoneRemake, "Dragon Quest III", 2008)).toEqual({
      seriesName: "Dragon Quest (Remake)",
      originalReleaseDate: "2009-01-01",
    });
    expect(readGameSeries(phoneRemake, "Dragon Quest III", null).seriesName).toBe("Dragon Quest (Remake)");
  });
});

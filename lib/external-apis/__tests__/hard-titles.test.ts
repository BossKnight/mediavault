import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lookupMediaDetails, searchMedia } from "@/lib/external-apis";
import { matchTitle } from "@/lib/import/match-title";
import { findScannedGame } from "@/lib/scanned-game";
import type { MediaType } from "@/types/media";

/*
 * Titles from a real collection that search, import or scanning once got wrong. Add a
 * row here when another turns up. The catalogs' ids, titles, dates and platforms are
 * theirs as of December 2026, so this catches our mistakes and not their changes.
 */

const seconds = (date: string) => Date.parse(date) / 1000;
const rawgGame = (id: number, name: string, released: string, platforms: string[]) => ({
  id,
  name,
  released,
  background_image: "https://media.rawg.io/media/games/1/a.jpg",
  platforms: platforms.map((platform) => ({ platform: { name: platform } })),
});
const igdbGame = (id: number, name: string, date: string, platforms: string[]) => ({
  id,
  name,
  first_release_date: seconds(date),
  cover: { image_id: `co${id}` },
  platforms: platforms.map((platform) => ({ name: platform })),
});

interface Catalogs {
  rawg: ReturnType<typeof rawgGame>[];
  igdb: ReturnType<typeof igdbGame>[];
}

const CLUE: Catalogs = {
  rawg: [rawgGame(53498, "Clue", "1998-01-01", ["Game Boy Advance", "SNES", "Genesis"])],
  igdb: [igdbGame(4380, "Clue", "1992-09-01", ["Super Nintendo Entertainment System", "Sega Mega Drive/Genesis"])],
};
const MINECRAFT: Catalogs = {
  rawg: [rawgGame(22509, "Minecraft", "2009-05-10", ["PC", "PlayStation 3", "Xbox 360", "Wii U"])],
  igdb: [
    igdbGame(140272, "Minecraft: PlayStation 3 Edition", "2013-12-17", ["PlayStation 3"]),
    igdbGame(84610, "Minecraft: Wii U Edition", "2015-12-17", ["Wii U"]),
  ],
};
const JACK: Catalogs = {
  rawg: [rawgGame(21960, "You Don't Know Jack HD", "2011-02-08", ["Xbox 360", "Wii", "PC", "PlayStation 3", "Nintendo DS"])],
  igdb: [igdbGame(5304, "You Don't Know Jack", "2011-02-08", ["PlayStation 3", "Wii", "Xbox 360", "Nintendo DS"])],
};

// Open Library's own answer for "Goosebumps Ghost Camp", saved 2026-12-28.
const GHOST_CAMP = [
  { key: "/works/OL72273W", title: "Goosebumps - Ghost Camp", author_name: ["Robert Lawrence Stine"], first_publish_year: 1996 },
  { key: "/works/OL72376W", title: "The Curse of Camp Cold Lake", author_name: ["Robert Lawrence Stine"], first_publish_year: 1994 },
  { key: "/works/OL15095146W", title: "Goosebumps Collection 14", author_name: ["Robert Lawrence Stine"], first_publish_year: 1999 },
];

let catalogs: Catalogs;

async function fetchStub(input: string | URL): Promise<Response> {
  const { hostname, pathname, searchParams } = new URL(input);
  if (hostname === "openlibrary.org") {
    // It really finds nothing for a dash on its own.
    return Response.json({ docs: searchParams.get("q")?.includes(" - ") ? [] : GHOST_CAMP });
  }
  if (hostname === "id.twitch.tv") return Response.json({ access_token: "token", expires_in: 5_000_000 });
  if (hostname === "api.igdb.com") return Response.json(pathname === "/v4/games" ? catalogs.igdb : []);
  return Response.json(pathname === "/api/games" ? { results: catalogs.rawg } : catalogs.rawg[0]);
}

beforeEach(() => {
  catalogs = { rawg: [], igdb: [] };
  vi.stubGlobal("fetch", fetchStub);
  vi.stubEnv("RAWG_API_KEY", "rawg-key");
  vi.stubEnv("IGDB_CLIENT_ID", "id");
  vi.stubEnv("IGDB_CLIENT_SECRET", "secret");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function importTitle(title: string, mediaType: MediaType, format: string | null, year: number | null = null) {
  const copies = [{ format, edition: null, seasons: [], completeSeries: false }];
  const match = matchTitle({ line: 1, title, mediaType, year, copies, isUnsure: false }, await searchMedia(title, mediaType));
  return match && { id: match.result.externalId, title: match.result.title, isCertain: match.isCertain };
}

describe("importing a hard title", () => {
  it.each([
    ["Clue", "SNES", null, CLUE, { id: "4380", title: "Clue", isCertain: false }],
    ["Clue", "SNES", 1992, CLUE, { id: "4380", title: "Clue", isCertain: true }],
    ["Minecraft", "PS3", null, MINECRAFT, { id: "140272", title: "Minecraft: PlayStation 3 Edition", isCertain: false }],
    ["Minecraft", "PC", null, MINECRAFT, { id: "22509", title: "Minecraft", isCertain: true }],
    ["Minecraft: PS3 Edition", "PS3", null, MINECRAFT, { id: "140272", title: "Minecraft: PlayStation 3 Edition", isCertain: true }],
    ["You Don't Know Jack", "DS", null, JACK, { id: "21960", title: "You Don't Know Jack", isCertain: true }],
  ])("settles %s on %s, year %s", async (title, format, year, listed, expected) => {
    catalogs = listed;

    expect(await importTitle(title, "GAME", format, year)).toEqual(expected);
  });

  it("finds a book with a dash in its title", async () => {
    expect(await importTitle("Goosebumps - Ghost Camp", "BOOK", "Paperback")).toEqual({
      id: "OL72273W",
      title: "Goosebumps - Ghost Camp",
      isCertain: true,
    });
  });
});

describe("scanning a hard title", () => {
  it.each([
    ["Clue - Super Nintendo", CLUE, "4380", false],
    ["Minecraft - PlayStation 3", MINECRAFT, "140272", false],
    ["Minecraft: PS3 Edition", MINECRAFT, "140272", true],
    ["You Don't Know Jack - Nintendo DS", JACK, "21960", true],
  ])("reads %s", async (productName, listed, expectedId, isCertain) => {
    catalogs = listed;

    const { results, game } = await findScannedGame(productName);

    expect(results[0]?.externalId).toBe(expectedId);
    expect(game.isCertain).toBe(isCertain);
  });
});

describe("an HD in RAWG's title", () => {
  const lookUpTitle = async (externalId: string) =>
    (await lookupMediaDetails({ source: "RAWG", externalId, mediaType: "GAME" }))?.title;

  it("stays off when the game's details are refreshed", async () => {
    catalogs = JACK;

    expect(await lookUpTitle("21960")).toBe("You Don't Know Jack");
  });

  it("is kept for a remaster of an older game", async () => {
    catalogs = {
      rawg: [rawgGame(1, "Okami HD", "2017-12-12", ["PlayStation 4"])],
      igdb: [{ ...igdbGame(2, "Okami", "2006-04-20", ["PlayStation 2"]), alternative_names: [{ name: "Okami HD" }] } as Catalogs["igdb"][0]],
    };

    expect(await lookUpTitle("1")).toBe("Okami HD");
  });
});

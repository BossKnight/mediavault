import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lookupMediaDetails, searchMedia } from "@/lib/external-apis";
import { matchTitle } from "@/lib/import/match-title";

const PROMO_ART = "https://media.rawg.io/media/games/1/a.jpg";
const coverOf = (imageId: string) => `https://images.igdb.com/igdb/image/upload/t_1080p/${imageId}.jpg`;

const rawgGame = (id: number, name: string, fields = {}) => ({
  id,
  name,
  released: "2019-11-15",
  background_image: PROMO_ART,
  ...fields,
});
const igdbGame = (name: string, image_id: string) => ({ name, cover: { image_id } });

let rawgResults: ReturnType<typeof rawgGame>[];
let answerIgdb: () => Response;
let igdbQueries: string[];
let rawgPaths: string[];

async function fetchStub(input: string | URL, init?: RequestInit): Promise<Response> {
  const { hostname, pathname } = new URL(input);
  if (hostname === "id.twitch.tv") return Response.json({ access_token: "token", expires_in: 5_000_000 });
  if (hostname === "api.igdb.com") {
    const query = String(init?.body);
    // These games are only asked for by name, to find their covers.
    if (query.startsWith("search") || pathname.endsWith("multiquery")) return Response.json([]);
    igdbQueries.push(query);
    return answerIgdb();
  }
  rawgPaths.push(pathname);
  return Response.json(pathname === "/api/games" ? { results: rawgResults } : rawgResults[0]);
}

const titlesFor = async (query: string) => (await searchMedia(query, "GAME")).map(({ title }) => title);
const lookUp = (externalId: string) => lookupMediaDetails({ source: "RAWG", externalId, mediaType: "GAME" });

beforeEach(() => {
  rawgResults = [rawgGame(282825, "Pokémon Sword and Shield")];
  answerIgdb = () => Response.json([igdbGame("Pokémon Sword", "sword"), igdbGame("Pokémon Shield", "shield")]);
  igdbQueries = [];
  rawgPaths = [];
  vi.stubGlobal("fetch", fetchStub);
  vi.stubEnv("RAWG_API_KEY", "rawg-key");
  vi.stubEnv("IGDB_CLIENT_ID", "id");
  vi.stubEnv("IGDB_CLIENT_SECRET", "secret");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("searching for a game sold in versions", () => {
  it("offers each version with its own id and box cover, the one searched for first", async () => {
    const results = await searchMedia("pokemon shield", "GAME");

    expect(results).toMatchObject([
      { externalId: "282825:shield", title: "Pokémon Shield", coverUrl: coverOf("shield") },
      { externalId: "282825:sword", title: "Pokémon Sword", coverUrl: coverOf("sword") },
    ]);
    expect(igdbQueries).toHaveLength(1);
  });

  it.each([
    ["Pokémon Red, Blue, Yellow", ["Pokémon Red Version", "Pokémon Blue Version", "Pokémon Yellow Version: Special Pikachu Edition"]],
    ["Pokémon Black 2, White 2", ["Pokémon Black Version 2", "Pokémon White Version 2"]],
    ["Pokémon X, Y", ["Pokémon X", "Pokémon Y"]],
    ["Pokémon: Let's Go, Pikachu! and Eevee!", ["Pokémon: Let's Go, Pikachu!", "Pokémon: Let's Go, Eevee!"]],
  ])("separates %s", async (listed, versions) => {
    rawgResults = [rawgGame(1, listed)];

    expect(await titlesFor("pokemon")).toEqual(versions);
  });

  it("leaves other games as they are", async () => {
    rawgResults = [rawgGame(1, "Pokémon Legends: Arceus"), rawgGame(2, "Pokémon Sword and Shield: The Crown Tundra")];

    const results = await searchMedia("pokemon", "GAME");

    expect(results.map(({ externalId, coverUrl }) => [externalId, coverUrl])).toEqual([["1", PROMO_ART], ["2", PROMO_ART]]);
    expect(igdbQueries).toEqual([]);
  });

  it("drops RAWG's stray listing of a version it already offers", async () => {
    rawgResults = [rawgGame(5, "Pokémon Red Version"), rawgGame(6, "Pokémon Red, Blue, Yellow")];

    expect(await titlesFor("pokemon red")).toEqual([
      "Pokémon Red Version",
      "Pokémon Blue Version",
      "Pokémon Yellow Version: Special Pikachu Edition",
    ]);
  });

  it("shows no cover rather than the shared art when IGDB is down", async () => {
    answerIgdb = () => new Response(null, { status: 503 });

    expect((await searchMedia("pokemon shield", "GAME")).map(({ coverUrl }) => coverUrl)).toEqual([null, null]);
  });

  it("lets an import settle on the version its line names", async () => {
    const results = await searchMedia("Pokémon Shield", "GAME");
    const row = { line: 1, title: "Pokémon Shield", mediaType: "GAME" as const, year: null, copies: [], isUnsure: false };

    expect(matchTitle(row, results)).toMatchObject({ isCertain: true, result: { externalId: "282825:shield" } });
  });
});

describe("a version's details", () => {
  it("come from the shared listing, without what names the other version", async () => {
    rawgResults = [
      rawgGame(282825, "Pokémon Sword and Shield", {
        description_raw: "Pokémon Sword and Pokémon Shield are set in Galar. You choose a partner.\n\nShield has its own Pokémon. Explore the Wild Area!",
        developers: [{ name: "Game Freak" }],
      }),
    ];

    const details = await lookUp("282825:sword");

    expect(rawgPaths).toEqual(["/api/games/282825"]);
    expect(details).toMatchObject({
      externalId: "282825:sword",
      title: "Pokémon Sword",
      creator: "Game Freak",
      coverUrl: coverOf("sword"),
      overview: "You choose a partner.\n\nExplore the Wild Area!",
    });
  });

  it("leave out whole sentences that run over several lines", async () => {
    const description_raw =
      "Set out in a new\nregion. All Pokémon X and Pokémon Y players\nshould install this update. Trade\nPokémon.\r\n\r\nPokémon X\nhas its own code.";
    rawgResults = [rawgGame(1, "Pokémon X, Y", { description_raw })];

    expect((await lookUp("1:y"))?.overview).toBe("Set out in a new\nregion. Trade\nPokémon.");
  });

  it("are empty where every sentence names the other version", async () => {
    rawgResults = [rawgGame(1, "Pokémon X, Y", { description_raw: "Pokémon X and Pokémon Y are games." })];

    expect((await lookUp("1:y"))?.overview).toBeNull();
  });

  it("aren't found for a version that doesn't exist", async () => {
    expect(await lookUp("282825:axe")).toBeNull();
  });
});

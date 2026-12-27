import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { updateGames } from "@/lib/game-updates";
import { prisma } from "@/lib/prisma";

const LONG_AGO = new Date("2026-01-01T00:00:00Z");
const PROMO_ART = "https://media.rawg.io/media/games/1/a.jpg";
const BOX = "https://images.igdb.com/igdb/image/upload/t_1080p/box.jpg";

let searches: string[];
let igdbStatus: number;
let igdbSeries: object;

async function fetchStub(input: string | URL, init?: RequestInit): Promise<Response> {
  if (new URL(input).hostname === "id.twitch.tv") return Response.json({ access_token: "t", expires_in: 5_000_000 });
  if (new URL(input).hostname === "api.rawg.io") return rawgAnswer();
  searches.push(/(?:search|name ~) "(.*?)"/.exec(String(init?.body))?.[1] ?? "");
  return Response.json([{ name: "Halo 3", cover: { image_id: "box" }, ...igdbSeries }], { status: igdbStatus });
}

let rawgAnswer: () => Response;

async function addGame(title: string, coverUrl: string | null, isInCollection = true, seriesName: string | null = "") {
  const item = await prisma.mediaItem.create({
    data: { source: "RAWG", mediaType: "GAME", externalId: title, title, coverUrl, seriesName, publisher: "", creator: "Known", esrbRating: "", updatedAt: LONG_AGO },
  });
  if (isInCollection) {
    const user = await prisma.user.upsert({
      where: { email: "collector@example.com" },
      update: {},
      create: { email: "collector@example.com", passwordHash: "unused" },
    });
    await prisma.userMediaProgress.create({ data: { userId: user.id, mediaItemId: item.id } });
  }
  return item.id;
}

beforeEach(() => {
  searches = [];
  igdbStatus = 200;
  igdbSeries = {};
  rawgAnswer = () => new Response(null, { status: 500 });
  vi.stubGlobal("fetch", fetchStub);
  vi.stubEnv("IGDB_CLIENT_ID", "id");
  vi.stubEnv("IGDB_CLIENT_SECRET", "secret");
  vi.stubEnv("RAWG_API_KEY", "key");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("updateGames", () => {
  it("replaces promo art with the box cover, and leaves the details' age alone", async () => {
    const id = await addGame("Halo 3", PROMO_ART);

    const summary = await updateGames();

    expect(summary).toEqual({ checked: 1, updated: 1, grouped: 0, published: 0, developed: 0, rated: 0 });
    expect(await prisma.mediaItem.findUnique({ where: { id } })).toMatchObject({ coverUrl: BOX, updatedAt: LONG_AGO });
  });

  it("only looks for games in a collection that have no box cover", async () => {
    await addGame("Boxed", BOX);
    await addGame("Nobody's", PROMO_ART, false);
    await addGame("Unmatched", null);

    const summary = await updateGames();

    expect(summary).toEqual({ checked: 1, updated: 0, grouped: 0, published: 0, developed: 0, rated: 0 });
    // By IGDB's search, then by the title's beginning.
    expect(searches).toEqual(["Unmatched", "Unmatched"]);
  });

  it("does nothing without IGDB's keys", async () => {
    vi.stubEnv("IGDB_CLIENT_ID", "");
    await addGame("Halo 3", PROMO_ART);

    expect(await updateGames()).toEqual({ checked: 0, updated: 0, grouped: 0, published: 0, developed: 0, rated: 0 });
    expect(searches).toEqual([]);
  });

  it("stops when IGDB is down", async () => {
    igdbStatus = 503;
    await addGame("Halo 3", PROMO_ART);
    await addGame("Halo 4", PROMO_ART);

    await expect(updateGames()).rejects.toThrow("503");
    expect(searches).toHaveLength(1);
  });

  it("doesn't match a game stored from IGDB by title, which could find another region's box", async () => {
    await prisma.mediaItem.update({ where: { id: await addGame("Mother 2", null) }, data: { source: "IGDB", externalId: "2899:japan" } });

    expect(await updateGames()).toEqual({ checked: 0, updated: 0, grouped: 0, published: 0, developed: 0, rated: 0 });
    expect(searches).toEqual([]);
  });

  it("finds the series and original date of a game that has its cover, and leaves the rest alone", async () => {
    igdbSeries = { first_release_date: Date.UTC(2007, 8, 25) / 1000, collections: [{ name: "Halo", games: [1, 2] }] };
    const id = await addGame("Halo 3", "https://images.igdb.com/igdb/image/upload/t_1080p/own.jpg", true, null);

    expect(await updateGames()).toEqual({ checked: 1, updated: 0, grouped: 1, published: 0, developed: 0, rated: 0 });

    expect(await prisma.mediaItem.findUnique({ where: { id } })).toMatchObject({
      seriesName: "Halo",
      originalReleaseDate: new Date("2007-09-25"),
      coverUrl: "https://images.igdb.com/igdb/image/upload/t_1080p/own.jpg",
      updatedAt: LONG_AGO,
    });
    expect(await updateGames()).toEqual({ checked: 0, updated: 0, grouped: 0, published: 0, developed: 0, rated: 0 });
  });

  it("asks only once about the series of a game IGDB doesn't have", async () => {
    const id = await addGame("Unlisted", BOX, true, null);

    await updateGames();

    expect(await prisma.mediaItem.findUnique({ where: { id } })).toMatchObject({ seriesName: "" });
    expect((await updateGames()).checked).toBe(0);
  });

  describe("publishers", () => {
    const RAWG_GAME = { id: 1, name: "Halo 3" };
    const IGDB_COMPANIES = { involved_companies: [{ publisher: true, company: { name: "IGDB's" } }] };

    async function addGameWithoutPublisher() {
      const id = await addGame("Halo 3", BOX);
      // Prisma would otherwise restart the details' age.
      await prisma.mediaItem.update({ where: { id }, data: { publisher: null, updatedAt: LONG_AGO } });
      return id;
    }

    it.each([
      ["RAWG's", { ...RAWG_GAME, publishers: [{ name: "RAWG's" }] }, IGDB_COMPANIES],
      ["IGDB's", RAWG_GAME, IGDB_COMPANIES],
      ["", RAWG_GAME, {}],
    ])("saves %j once, and leaves the details' age alone", async (publisher, rawgGame, companies) => {
      rawgAnswer = () => Response.json(rawgGame);
      igdbSeries = companies;
      const id = await addGameWithoutPublisher();

      expect(await updateGames()).toEqual({ checked: 1, updated: 0, grouped: 0, published: 1, developed: 0, rated: 0 });

      expect(await prisma.mediaItem.findUnique({ where: { id } })).toMatchObject({ publisher, updatedAt: LONG_AGO });
      expect((await updateGames()).checked).toBe(0);
    });

    it("asks again another day when RAWG is down", async () => {
      igdbSeries = IGDB_COMPANIES;
      const id = await addGameWithoutPublisher();

      expect(await updateGames()).toEqual({ checked: 1, updated: 0, grouped: 0, published: 0, developed: 0, rated: 0 });

      expect(await prisma.mediaItem.findUnique({ where: { id } })).toMatchObject({ publisher: null });
    });
  });

  it.each([
    ["RAWG's", { id: 1, name: "Halo 3", developers: [{ name: "RAWG's" }] }, "IGDB's"],
    ["IGDB's", { id: 1, name: "Halo 3" }, "IGDB's"],
    ["", { id: 1, name: "Halo 3" }, null],
  ])("saves %j as a missing developer once, keeping the publisher", async (creator, rawgGame, igdbName) => {
    rawgAnswer = () => Response.json(rawgGame);
    igdbSeries = igdbName ? { involved_companies: [{ developer: true, company: { name: igdbName } }] } : {};
    const id = await addGame("Halo 3", BOX);
    await prisma.mediaItem.update({ where: { id }, data: { creator: null, publisher: "Microsoft" } });

    expect(await updateGames()).toMatchObject({ checked: 1, published: 0, developed: 1 });

    expect(await prisma.mediaItem.findUnique({ where: { id } })).toMatchObject({ creator, publisher: "Microsoft" });
    expect((await updateGames()).checked).toBe(0);
  });

  describe("ESRB ratings and Metacritic scores", () => {
    const RAWG_GAME = { id: 1, name: "Halo 3" };
    const SCORES = [{ metascore: 94, platform: { name: "Xbox 360" } }];
    const IGDB_RATINGS = {
      age_ratings: [
        { organization: { name: "PEGI" }, rating_category: { rating: "16" } },
        { organization: { name: "ESRB" }, rating_category: { rating: "T" } },
      ],
    };

    async function addUnratedGame() {
      const id = await addGame("Halo 3", BOX);
      await prisma.mediaItem.update({ where: { id }, data: { esrbRating: null, updatedAt: LONG_AGO } });
      return id;
    }

    it.each([
      ["T", [{ platform: "Xbox 360", score: 94 }], { ...RAWG_GAME, esrb_rating: { name: "Adults Only" }, metacritic_platforms: SCORES }, IGDB_RATINGS],
      ["M", null, { ...RAWG_GAME, esrb_rating: { name: "Mature" } }, {}],
      ["T", null, RAWG_GAME, IGDB_RATINGS],
      ["", null, RAWG_GAME, {}],
    ])("saves %j and %j once, and leaves the details' age alone", async (esrbRating, metacriticScores, rawgGame, ratings) => {
      rawgAnswer = () => Response.json(rawgGame);
      igdbSeries = ratings;
      const id = await addUnratedGame();

      expect(await updateGames()).toMatchObject({ checked: 1, rated: 1, published: 0, developed: 0 });

      expect(await prisma.mediaItem.findUnique({ where: { id } })).toMatchObject({
        esrbRating,
        metacriticScores,
        creator: "Known",
        updatedAt: LONG_AGO,
      });
      expect((await updateGames()).checked).toBe(0);
    });

    it("asks again another day when RAWG is down", async () => {
      igdbSeries = IGDB_RATINGS;
      const id = await addUnratedGame();

      expect(await updateGames()).toMatchObject({ checked: 1, rated: 0 });

      expect(await prisma.mediaItem.findUnique({ where: { id } })).toMatchObject({ esrbRating: null });
    });
  });
});

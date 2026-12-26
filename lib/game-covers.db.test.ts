import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { updateGameCovers } from "@/lib/game-covers";
import { prisma } from "@/lib/prisma";

const LONG_AGO = new Date("2026-01-01T00:00:00Z");
const PROMO_ART = "https://media.rawg.io/media/games/1/a.jpg";
const BOX = "https://images.igdb.com/igdb/image/upload/t_1080p/box.jpg";

let searches: string[];
let igdbStatus: number;

async function fetchStub(input: string | URL, init?: RequestInit): Promise<Response> {
  if (new URL(input).hostname === "id.twitch.tv") return Response.json({ access_token: "t", expires_in: 5_000_000 });
  searches.push(/(?:search|name ~) "(.*?)"/.exec(String(init?.body))?.[1] ?? "");
  return Response.json([{ name: "Halo 3", cover: { image_id: "box" } }], { status: igdbStatus });
}

async function addGame(title: string, coverUrl: string | null, isInCollection = true) {
  const item = await prisma.mediaItem.create({
    data: { source: "RAWG", mediaType: "GAME", externalId: title, title, coverUrl, updatedAt: LONG_AGO },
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
  vi.stubGlobal("fetch", fetchStub);
  vi.stubEnv("IGDB_CLIENT_ID", "id");
  vi.stubEnv("IGDB_CLIENT_SECRET", "secret");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("updateGameCovers", () => {
  it("replaces promo art with the box cover, and leaves the details' age alone", async () => {
    const id = await addGame("Halo 3", PROMO_ART);

    const summary = await updateGameCovers();

    expect(summary).toEqual({ checked: 1, updated: 1 });
    expect(await prisma.mediaItem.findUnique({ where: { id } })).toMatchObject({ coverUrl: BOX, updatedAt: LONG_AGO });
  });

  it("only looks for games in a collection that have no box cover", async () => {
    await addGame("Boxed", BOX);
    await addGame("Nobody's", PROMO_ART, false);
    await addGame("Unmatched", null);

    const summary = await updateGameCovers();

    expect(summary).toEqual({ checked: 1, updated: 0 });
    // By IGDB's search, then by the title's beginning.
    expect(searches).toEqual(["Unmatched", "Unmatched"]);
  });

  it("does nothing without IGDB's keys", async () => {
    vi.stubEnv("IGDB_CLIENT_ID", "");
    await addGame("Halo 3", PROMO_ART);

    expect(await updateGameCovers()).toEqual({ checked: 0, updated: 0 });
    expect(searches).toEqual([]);
  });

  it("stops when IGDB is down", async () => {
    igdbStatus = 503;
    await addGame("Halo 3", PROMO_ART);
    await addGame("Halo 4", PROMO_ART);

    await expect(updateGameCovers()).rejects.toThrow("503");
    expect(searches).toHaveLength(1);
  });

  it("doesn't match a game stored from IGDB by title, which could find another region's box", async () => {
    await prisma.mediaItem.update({ where: { id: await addGame("Mother 2", null) }, data: { source: "IGDB", externalId: "2899:japan" } });

    expect(await updateGameCovers()).toEqual({ checked: 0, updated: 0 });
    expect(searches).toEqual([]);
  });
});

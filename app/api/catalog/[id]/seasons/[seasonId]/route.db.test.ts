import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUserId = vi.hoisted(() => vi.fn());
vi.mock("@/lib/session", () => ({ getCurrentUserId }));

import { PUT as saveEpisodeRoute } from "@/app/api/catalog/[id]/episodes/[episodeId]/route";
import { GET, PUT } from "@/app/api/catalog/[id]/seasons/[seasonId]/route";
import { GET as loadSeasonsRoute } from "@/app/api/catalog/[id]/seasons/route";
import { prisma } from "@/lib/prisma";

const SEASON = 11;
const PILOT = 100;
const SECOND = 101;
let entryId: string;

const url = "http://localhost/api/catalog/entry";
const put = (body: unknown) => new Request(url, { method: "PUT", body: JSON.stringify(body) });
const at = <Name extends string>(name: Name, partId: string | number, id = entryId) => ({
  params: Promise.resolve({ id, [name]: String(partId) } as { id: string } & Record<Name, string>),
});

const loadEpisodes = (seasonId: string | number) => GET(new Request(url), at("seasonId", seasonId));
const saveSeason = (body: unknown, seasonId: string | number = SEASON) => PUT(put(body), at("seasonId", seasonId));
const saveEpisode = (body: unknown, episodeId: string | number = PILOT) => saveEpisodeRoute(put(body), at("episodeId", episodeId));
async function readSeasons() {
  const response = await loadSeasonsRoute(new Request(url), { params: Promise.resolve({ id: entryId }) });
  return ((await response.json()) as { seasons: unknown[] }).seasons;
}

const addUser = (email: string) => prisma.user.create({ data: { email, passwordHash: "unused" } });

beforeEach(async () => {
  const { id: userId } = await addUser("collector@example.com");
  const season = {
    tmdbId: SEASON,
    number: 1,
    name: "Season 1",
    posterPath: "/one.jpg",
    checkedAt: new Date(),
    episodes: {
      create: [
        { tmdbId: SECOND, number: 2, name: "Second" },
        { tmdbId: PILOT, number: 1, name: "Pilot", overview: "It begins.", runtimeMinutes: 44 },
      ],
    },
  };
  const entry = await prisma.userMediaProgress.create({
    data: {
      user: { connect: { id: userId } },
      mediaItem: {
        create: { source: "TMDB", mediaType: "TV", externalId: "1", title: "American Chopper", seasons: { create: season } },
      },
    },
  });
  entryId = entry.id;
  getCurrentUserId.mockReset().mockResolvedValue(userId);
});

describe("GET /api/catalog/[id]/seasons/[seasonId]", () => {
  it("lists a season's episodes in order", async () => {
    const { episodes } = await (await loadEpisodes(SEASON)).json();

    expect(episodes).toMatchObject([{ id: PILOT, name: "Pilot", rating: null, automatic: {} }, { id: SECOND }]);
  });

  it("puts episodes in the order the user numbered them", async () => {
    await saveEpisode({ numberOverride: 3 });

    const { episodes } = await (await loadEpisodes(SEASON)).json();

    expect(episodes).toMatchObject([{ id: SECOND }, { id: PILOT, number: 3, automatic: { number: 1 } }]);
  });

  it("finds a season split off a long one, whose id is negative", async () => {
    await prisma.season.update({ where: { tmdbId: SEASON }, data: { tmdbId: -1002 } });

    expect((await loadEpisodes(-1002)).status).toBe(200);
    expect((await saveSeason({ rating: 4 }, -1002)).status).toBe(200);
  });

  it("returns 404 for a missing season or one that isn't a number", async () => {
    expect((await loadEpisodes(12)).status).toBe(404);
    expect((await loadEpisodes("one")).status).toBe(404);
  });
});

describe("PUT /api/catalog/[id]/seasons/[seasonId]", () => {
  it("saves a rating and corrections, beside what TMDB says", async () => {
    const response = await saveSeason({
      rating: 4,
      nameOverride: " The First ",
      airDateOverride: "2003-03-31",
      coverUrlOverride: "https://example.com/one.jpg",
    });

    const { season } = await response.json();
    expect(season).toMatchObject({ rating: 4, name: "The First", number: 1, posterUrl: "https://example.com/one.jpg" });
    expect(season.automatic).toEqual({
      name: "Season 1",
      airDate: null,
      posterUrl: "https://image.tmdb.org/t/p/w500/one.jpg",
    });
    expect(await readSeasons()).toEqual([season]);
  });

  it("follows TMDB again for whatever is left out, keeping no empty row", async () => {
    await saveSeason({ rating: 4, nameOverride: "The First" });
    await saveSeason({ rating: 5 });
    expect(await prisma.seasonEdit.findMany()).toMatchObject([{ rating: 5, nameOverride: null }]);

    await saveSeason({ rating: null });

    expect(await prisma.seasonEdit.count()).toBe(0);
  });

  it("refuses a rating over 5, a cover that isn't a link, and no edit at all", async () => {
    expect((await saveSeason({ rating: 6 })).status).toBe(400);
    expect((await saveSeason({ coverUrlOverride: "javascript:alert(1)" })).status).toBe(400);
    expect((await saveSeason({ coverUrlOverride: "http://example.com/one.jpg" })).status).toBe(400);
    expect((await saveSeason(null)).status).toBe(400);
    expect(await prisma.seasonEdit.count()).toBe(0);
  });
});

describe("PUT /api/catalog/[id]/episodes/[episodeId]", () => {
  it("saves a rating, corrections and other titles", async () => {
    const response = await saveEpisode({ rating: 3, runtimeOverride: 50, overviewOverride: "Mine.", englishTitle: "The Start" });

    const { episode } = await response.json();
    expect(episode).toMatchObject({
      rating: 3,
      runtimeMinutes: 50,
      overview: "Mine.",
      englishTitle: "The Start",
      automatic: { runtimeMinutes: 44, overview: "It begins." },
    });
  });

  it("keeps no empty row", async () => {
    await saveEpisode({ rating: 3 });
    await saveEpisode({});

    expect(await prisma.episodeEdit.count()).toBe(0);
  });

  it("refuses a date that isn't one, and an episode it can't find", async () => {
    expect((await saveEpisode({ airDateOverride: "2003" })).status).toBe(400);
    expect((await saveEpisode({ rating: 3 }, 999)).status).toBe(404);
  });
});

describe("who can see and edit", () => {
  const requests = () => [loadEpisodes(SEASON), saveSeason({ rating: 1 }), saveEpisode({ rating: 1 })];
  const statuses = async () => (await Promise.all(requests())).map(({ status }) => status);

  it("refuses everyone who is signed out", async () => {
    getCurrentUserId.mockResolvedValue(null);

    expect(await statuses()).toEqual([401, 401, 401]);
  });

  it("finds nothing in someone else's entry", async () => {
    getCurrentUserId.mockResolvedValue((await addUser("other@example.com")).id);

    expect(await statuses()).toEqual([404, 404, 404]);
    expect(await prisma.seasonEdit.count()).toBe(0);
  });

  it("keeps one user's edits out of another's vault", async () => {
    await saveSeason({ rating: 4, nameOverride: "Mine" });
    const { id: userId } = await addUser("other@example.com");
    const { mediaItemId } = await prisma.userMediaProgress.findUniqueOrThrow({ where: { id: entryId } });
    entryId = (await prisma.userMediaProgress.create({ data: { userId, mediaItemId } })).id;
    getCurrentUserId.mockResolvedValue(userId);

    expect(await readSeasons()).toMatchObject([{ name: "Season 1", rating: null }]);
  });
});

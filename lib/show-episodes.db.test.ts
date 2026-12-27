import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TmdbEpisodeOrder, TmdbSeason } from "@/lib/external-apis/types";
import { prisma } from "@/lib/prisma";
import { updateEpisodes, updateShowEpisodes } from "@/lib/show-episodes";

const NOW = new Date("2026-06-30T16:00:00Z");
const LATER = new Date(NOW.getTime() + 8 * 24 * 60 * 60 * 1000);
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

// TMDB's shows by id, and every request made for one.
let shows: Record<string, TmdbSeason[]>;
let orders: TmdbEpisodeOrder[];
let asked: { showId: string; appended: string[] }[];

const episode = (id: number, number: number, name = `Name ${id}`) => ({
  id,
  episode_number: number,
  name,
  overview: "Paul builds a bike.",
  air_date: "2003-04-14",
  runtime: 44,
});
const season = (id: number, number: number, episodes: TmdbSeason["episodes"] = []): TmdbSeason => ({
  id,
  season_number: number,
  name: `Season ${number}`,
  overview: "",
  air_date: "2003-03-31",
  poster_path: "/one.jpg",
  episodes,
});

function addShow(externalId: string, fields: { showStatus?: string; checkedAt?: Date; isListed?: boolean } = {}) {
  const { showStatus, checkedAt, isListed = true } = fields;
  return prisma.mediaItem.create({
    data: {
      source: "TMDB",
      mediaType: "TV",
      externalId,
      title: externalId,
      showStatus,
      ...(checkedAt && { seasons: { create: { tmdbId: Number(externalId), number: 1, name: "Season 1", checkedAt } } }),
      ...(isListed && {
        progress: { create: { user: { create: { email: `${externalId}@example.com`, passwordHash: "unused" } } } },
      }),
    },
  });
}
const readEpisodes = () => prisma.episode.findMany({ orderBy: { tmdbId: "asc" } });

beforeEach(() => {
  shows = {};
  orders = [];
  asked = [];
  vi.stubEnv("TMDB_API_KEY", "tmdb-key");
  vi.stubGlobal("fetch", async (input: URL) => {
    if (input.pathname.endsWith("/episode_groups")) {
      return Response.json({ results: orders.map((order) => ({ ...order, groups: undefined })) });
    }
    if (input.pathname.includes("/tv/episode_group/")) {
      return Response.json(orders.find(({ id }) => input.pathname.endsWith(`/${id}`)));
    }
    const showId = input.pathname.split("/").at(-1) ?? "";
    const appended = input.searchParams.get("append_to_response")?.split(",") ?? [];
    asked.push({ showId, appended });
    if (showId === "500") return new Response(null, { status: 500 });
    const seasons = shows[showId];
    if (!seasons) return new Response(null, { status: 404 });
    const details = seasons.filter(({ season_number }) => appended.includes(`season/${season_number}`));
    return Response.json({
      seasons: seasons.map((listed) => ({ ...listed, episodes: undefined })),
      ...Object.fromEntries(details.map((detail) => [`season/${detail.season_number}`, detail])),
    });
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("updateShowEpisodes", () => {
  it("saves every season with its episodes", async () => {
    const show = await addShow("1");
    shows["1"] = [season(10, 0), season(11, 1, [episode(100, 1), episode(101, 2)])];

    expect(await updateShowEpisodes(show, NOW)).toBe(2);

    expect(await prisma.season.findMany({ orderBy: { number: "asc" } })).toMatchObject([
      { tmdbId: 10, number: 0 },
      { tmdbId: 11, number: 1, overview: null, posterPath: "/one.jpg", checkedAt: NOW },
    ]);
    expect((await readEpisodes())[0]).toEqual({
      tmdbId: 100,
      seasonId: 11,
      number: 1,
      name: "Name 100",
      overview: "Paul builds a bike.",
      airDate: new Date("2003-04-14"),
      runtimeMinutes: 44,
    });
  });

  it("asks for at most 20 seasons at a time, and finds ones numbered by year", async () => {
    const show = await addShow("1");
    shows["1"] = [season(11, 1, [episode(100, 1)]), season(12, 2003, [episode(101, 1)])];

    expect(await updateShowEpisodes(show, NOW)).toBe(2);

    expect(asked.map(({ appended }) => appended.length)).toEqual([20, 1]);
  });

  it("follows episodes that are renamed, moved, added or removed", async () => {
    const show = await addShow("1");
    shows["1"] = [season(11, 1, [episode(100, 1), episode(101, 2)]), season(12, 2, [episode(102, 1)])];
    await updateShowEpisodes(show, NOW);
    shows["1"] = [season(11, 1, [episode(100, 1, "Pilot"), episode(102, 2), episode(103, 3)])];

    await updateShowEpisodes(show, NOW);

    expect(await readEpisodes()).toMatchObject([
      { tmdbId: 100, name: "Pilot" },
      { tmdbId: 102, seasonId: 11, number: 2 },
      { tmdbId: 103 },
    ]);
    expect(await prisma.season.count()).toBe(1);
  });

  it("keeps what TMDB drops when someone rated or edited it", async () => {
    const show = await addShow("1");
    shows["1"] = [
      season(11, 1, [episode(100, 1)]),
      season(12, 2, [episode(101, 1), episode(102, 2)]),
      season(13, 3, [episode(103, 1)]),
    ];
    await updateShowEpisodes(show, NOW);
    const user = await prisma.user.create({ data: { email: "rater@example.com", passwordHash: "unused" } });
    const { id: progressId } = await prisma.userMediaProgress.create({ data: { userId: user.id, mediaItemId: show.id } });
    await prisma.episodeEdit.create({ data: { progressId, episodeId: 101, rating: 4 } });
    shows["1"] = [season(11, 1, [episode(100, 1)])];

    await updateShowEpisodes(show, LATER);

    expect((await readEpisodes()).map(({ tmdbId }) => tmdbId)).toEqual([100, 101]);
    // The dropped season stays for its rated episode, and doesn't make the show look overdue.
    expect((await prisma.season.findMany({ orderBy: { number: "asc" } })).map(({ tmdbId }) => tmdbId)).toEqual([11, 12]);
    asked = [];
    await updateEpisodes(LATER);
    expect(asked).toEqual([]);
  });

  it("keeps what's stored when TMDB no longer has the show", async () => {
    const show = await addShow("1");
    shows["1"] = [season(11, 1, [episode(100, 1)])];
    await updateShowEpisodes(show, NOW);
    shows = {};

    expect(await updateShowEpisodes(show, NOW)).toBe(0);
    expect(await readEpisodes()).toHaveLength(1);
  });
});

describe("a show TMDB keeps as one long season", () => {
  const PRODUCTION = 6;
  const STORY_ARC = 5;
  const makeOrder = (id: string, type: number, parts: Record<string, number[]>): TmdbEpisodeOrder => ({
    id,
    type,
    groups: Object.entries(parts).map(([name, ids]) => ({
      name,
      episodes: ids.map((episodeId, order) => ({ id: episodeId, order })),
    })),
  });
  const readSeasons = () =>
    prisma.season.findMany({
      orderBy: { number: "asc" },
      select: { tmdbId: true, number: true, name: true, episodes: { select: { tmdbId: true, number: true } } },
    });
  const SPLIT = [
    { tmdbId: 11, number: 1, episodes: [{ tmdbId: 100, number: 1 }] },
    { tmdbId: -1002, number: 2, name: "Season 2", episodes: [{ tmdbId: 101, number: 1 }] },
  ];

  async function addLongShow(ownedSeasons: number[]) {
    const show = await addShow("1");
    shows["1"] = [season(11, 1, [episode(100, 1), episode(101, 2)])];
    orders = [
      makeOrder("arcs", STORY_ARC, { "Season 1": [101], "Season 2": [100] }),
      makeOrder("seasons", PRODUCTION, { "Season 1": [100], "Season 2": [101] }),
    ];
    const { id: progressId } = await prisma.userMediaProgress.findFirstOrThrow({ where: { mediaItemId: show.id } });
    await prisma.copy.create({ data: { progressId, seasons: ownedSeasons } });
    return { show, progressId };
  }

  it("is split by the production order when someone owns a later season", async () => {
    const { show } = await addLongShow([1, 2]);

    expect(await updateShowEpisodes(show, NOW)).toBe(2);

    expect(await readSeasons()).toMatchObject(SPLIT);
  });

  it("stays as it is when every owned season is listed, or no order suits it", async () => {
    const { show, progressId } = await addLongShow([1]);
    await updateShowEpisodes(show, NOW);
    expect(await readSeasons()).toMatchObject([{ tmdbId: 11, episodes: [{ tmdbId: 100 }, { tmdbId: 101 }] }]);

    await prisma.copy.updateMany({ where: { progressId }, data: { seasons: [3] } });
    await updateShowEpisodes(show, NOW);

    expect(await prisma.season.count()).toBe(1);
  });

  it("keeps ratings given before the split, and stays split once the copy is gone", async () => {
    const { show, progressId } = await addLongShow([1]);
    await updateShowEpisodes(show, NOW);
    await prisma.episodeEdit.create({ data: { progressId, episodeId: 101, rating: 5 } });
    await prisma.seasonEdit.create({ data: { progressId, seasonId: 11, rating: 4 } });
    await prisma.copy.updateMany({ where: { progressId }, data: { seasons: [2] } });
    await updateShowEpisodes(show, NOW);
    await prisma.copy.deleteMany({ where: { progressId } });

    await updateShowEpisodes(show, NOW);

    expect(await readSeasons()).toMatchObject(SPLIT);
    expect(await prisma.episodeEdit.findMany()).toMatchObject([{ episodeId: 101, rating: 5 }]);
    expect(await prisma.seasonEdit.findMany()).toMatchObject([{ seasonId: 11, rating: 4 }]);
  });
});

describe("updateEpisodes", () => {
  it("asks about new shows first, then again after a week, or five months once a show has ended", async () => {
    await addShow("1", { checkedAt: daysAgo(6) });
    await addShow("2", { checkedAt: daysAgo(8), showStatus: "Returning" });
    await addShow("3", { checkedAt: daysAgo(149), showStatus: "Ended" });
    await addShow("4", { checkedAt: daysAgo(151), showStatus: "Ended" });
    await addShow("5");
    await addShow("6", { isListed: false });

    await updateEpisodes(NOW);

    expect(asked.map(({ showId }) => showId)).toEqual(["5", "4", "2"]);
  });

  it("carries on after a show that fails", async () => {
    await addShow("500");
    await addShow("7");
    shows["7"] = [season(11, 1, [episode(100, 1)])];

    expect(await updateEpisodes(NOW)).toEqual({ checked: 1, episodes: 1 });
  });

  it("stops when TMDB can't be used at all", async () => {
    vi.stubEnv("TMDB_API_KEY", "");
    for (const id of ["1", "2", "3", "4"]) await addShow(id);

    expect(await updateEpisodes(NOW)).toEqual({ checked: 0, episodes: 0 });
    expect(console.warn).toHaveBeenCalledTimes(3);
  });
});

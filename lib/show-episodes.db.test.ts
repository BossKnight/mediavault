import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TmdbSeason } from "@/lib/external-apis/types";
import { prisma } from "@/lib/prisma";
import { updateEpisodes, updateShowEpisodes } from "@/lib/show-episodes";

const NOW = new Date("2026-06-30T16:00:00Z");
const LATER = new Date(NOW.getTime() + 8 * 24 * 60 * 60 * 1000);
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

// TMDB's shows by id, and every request made for one.
let shows: Record<string, TmdbSeason[]>;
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
  asked = [];
  vi.stubEnv("TMDB_API_KEY", "tmdb-key");
  vi.stubGlobal("fetch", async (input: URL) => {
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

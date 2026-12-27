import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUserId = vi.hoisted(() => vi.fn());
vi.mock("@/lib/session", () => ({ getCurrentUserId }));

import { GET } from "@/app/api/catalog/[id]/seasons/route";
import { prisma } from "@/lib/prisma";

const request = new Request("http://localhost/api/catalog/entry/seasons");
const loadSeasons = (id: string) => GET(request, { params: Promise.resolve({ id }) });

const PILOT = { number: 1, name: "Pilot", overview: "It begins.", airDate: null, runtimeMinutes: 44 };
let fetchTmdb: ReturnType<typeof vi.fn>;
let entryId: string;
let mediaItemId: string;

const addSeason = () =>
  prisma.season.create({
    data: {
      tmdbId: 11,
      mediaItemId,
      number: 1,
      name: "Season 1",
      airDate: new Date("2003-03-31"),
      checkedAt: new Date(),
      episodes: { create: [{ ...PILOT, tmdbId: 101, number: 2, name: "Second" }, { ...PILOT, tmdbId: 100 }] },
    },
  });

beforeEach(async () => {
  fetchTmdb = vi.fn();
  vi.stubGlobal("fetch", fetchTmdb);
  vi.stubEnv("TMDB_API_KEY", "tmdb-key");
  const entry = await prisma.userMediaProgress.create({
    data: {
      user: { create: { email: "collector@example.com", passwordHash: "unused" } },
      mediaItem: { create: { source: "TMDB", mediaType: "TV", externalId: "1", title: "American Chopper" } },
    },
  });
  entryId = entry.id;
  mediaItemId = entry.mediaItemId;
  getCurrentUserId.mockReset().mockResolvedValue(entry.userId);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/catalog/[id]/seasons", () => {
  it("lists stored seasons without asking TMDB", async () => {
    await addSeason();

    const response = await loadSeasons(entryId);

    expect(await response.json()).toEqual({
      seasons: [
        {
          id: 11,
          number: 1,
          name: "Season 1",
          overview: null,
          airDate: "2003-03-31T00:00:00.000Z",
          posterUrl: null,
          rating: null,
          episodeCount: 2,
          automatic: {},
        },
      ],
    });
    expect(fetchTmdb).not.toHaveBeenCalled();
  });

  it("looks up a show that has none stored", async () => {
    const season = { id: 11, season_number: 1, name: "Season 1" };
    fetchTmdb.mockResolvedValue(
      Response.json({ seasons: [season], "season/1": { ...season, episodes: [{ id: 100, episode_number: 1, name: "Pilot" }] } }),
    );

    const { seasons } = await (await loadSeasons(entryId)).json();

    expect(seasons).toMatchObject([{ number: 1, episodeCount: 1 }]);
  });

  it("answers with no seasons when TMDB can't be reached", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    fetchTmdb.mockRejectedValue(new Error("down"));

    const response = await loadSeasons(entryId);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ seasons: [] });
  });

  it("returns 404 for someone else's entry, and 401 when signed out", async () => {
    getCurrentUserId.mockResolvedValue("someone-else");
    expect((await loadSeasons(entryId)).status).toBe(404);

    getCurrentUserId.mockResolvedValue(null);
    expect((await loadSeasons(entryId)).status).toBe(401);
  });
});

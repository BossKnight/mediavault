import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchMedia } from "@/lib/external-apis";

type Show = { id: number; name: string };

let ordinary: Show[];
let adult: Show[];
let adultStatus: number;
let adultSearches: number;

function tmdbStub(address: URL): Promise<Response> {
  if (address.searchParams.get("include_adult") === "false") {
    return Promise.resolve(Response.json({ results: ordinary }));
  }
  adultSearches += 1;
  return Promise.resolve(Response.json({ results: [...ordinary, ...adult] }, { status: adultStatus }));
}

const titles = (results: { title: string }[]) => results.map(({ title }) => title);

beforeEach(() => {
  ordinary = [];
  adult = [];
  adultStatus = 200;
  adultSearches = 0;
  vi.stubGlobal("fetch", tmdbStub);
  vi.stubEnv("TMDB_API_KEY", "tmdb-key");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("searching TMDB for adult titles", () => {
  it.each(["TV", "MOVIE"] as const)("finds and labels one when nothing else matches (%s)", async (mediaType) => {
    adult = [{ id: 1, name: "Night Lesson", title: "Night Lesson" } as Show];

    const results = await searchMedia("night les", mediaType);

    expect(results).toMatchObject([{ externalId: "1", title: "Night Lesson", isAdult: true }]);
  });

  it("doesn't look for them when an ordinary title matches", async () => {
    ordinary = [{ id: 1, name: "The Office" }];
    adult = [{ id: 2, name: "Office" }];

    const results = await searchMedia("office", "TV");

    expect(titles(results)).toEqual(["The Office"]);
    expect(adultSearches).toBe(0);
  });

  it("adds only the exact title to ordinary results, first and labelled", async () => {
    ordinary = [{ id: 1, name: "Night Lessons at School" }];
    adult = [{ id: 2, name: "Night Lesson Extra" }, { id: 3, name: "Night Lesson" }];

    const results = await searchMedia("Night Lesson", "TV");

    expect(titles(results)).toEqual(["Night Lesson", "Night Lessons at School"]);
    expect(results.map(({ isAdult }) => isAdult)).toEqual([true, undefined]);
  });

  it("keeps the ordinary results when the adult search fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    ordinary = [{ id: 1, name: "Night Lessons at School" }];
    adultStatus = 500;

    expect(titles(await searchMedia("Night Lesson", "TV"))).toEqual(["Night Lessons at School"]);
  });

  it("reports a failed adult search when there is nothing else to show", async () => {
    adultStatus = 500;

    await expect(searchMedia("Night Lesson", "TV")).rejects.toThrow("status 500");
  });

  it("returns nothing when TMDB has no such title", async () => {
    expect(await searchMedia("zzzz", "TV")).toEqual([]);
  });
});

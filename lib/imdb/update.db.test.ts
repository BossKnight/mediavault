import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { updateImdbData } from "@/lib/imdb/update";
import { prisma } from "@/lib/prisma";

const SUNDAY = new Date("2026-12-20T11:00:00Z");
const MONDAY = new Date("2026-12-21T11:00:00Z");
const LONG_AGO = new Date("2026-01-01T00:00:00Z");

const FILES: Record<string, string> = {
  "title.ratings": "tt1\t8.5\t1000\ntt2\t6.1\t20\n",
  "title.principals": 'tt1\t1\tnm1\tactor\t\\N\t["Hero"]\ntt1\t2\tnm2\tdirector\t\\N\t\\N\n',
  "name.basics": "nm1\tAn Actor\nnm2\tA Director\n",
};

let requested: string[];
let tmdbResponse: (path: string) => Response;

function fetchStub(input: string | URL) {
  const url = new URL(input);
  if (url.hostname === "api.themoviedb.org") return Promise.resolve(tmdbResponse(url.pathname));
  const file = url.pathname.slice(1).replace(".tsv.gz", "");
  requested.push(file);
  return Promise.resolve(new Response(gzipSync(FILES[file] ?? "")));
}

async function addMovie(externalId: string, imdbId: string | null, createdAt = LONG_AGO) {
  const user = await prisma.user.upsert({
    where: { email: "collector@example.com" },
    update: {},
    create: { email: "collector@example.com", passwordHash: "unused" },
  });
  const entry = await prisma.userMediaProgress.create({
    data: {
      createdAt,
      user: { connect: { id: user.id } },
      mediaItem: {
        create: { source: "TMDB", mediaType: "MOVIE", externalId, imdbId, title: externalId, updatedAt: LONG_AGO },
      },
    },
  });
  return entry.mediaItemId;
}

const readMovie = (id: string) =>
  prisma.mediaItem.findUniqueOrThrow({ where: { id }, include: { credits: { orderBy: { position: "asc" } } } });

beforeEach(() => {
  requested = [];
  tmdbResponse = () => new Response(null, { status: 503 });
  vi.stubGlobal("fetch", fetchStub);
  vi.stubEnv("TMDB_API_KEY", "test-key");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("updateImdbData", () => {
  it("saves ratings, votes and credits without touching updatedAt", async () => {
    const id = await addMovie("100", "tt1");

    const summary = await updateImdbData(SUNDAY);

    expect(summary).toEqual({ linked: 0, rated: 1, credited: 1 });
    const movie = await readMovie(id);
    expect(movie).toMatchObject({ imdbRating: 8.5, imdbVotes: 1000, updatedAt: LONG_AGO });
    expect(movie.credits.map(({ kind, name, role }) => [kind, name, role])).toEqual([
      ["CAST", "An Actor", "Hero"],
      ["CREW", "A Director", "Director"],
    ]);
  });

  it("replaces credits rather than repeating them", async () => {
    const id = await addMovie("100", "tt1");

    await updateImdbData(SUNDAY);
    await updateImdbData(SUNDAY);

    expect((await readMovie(id)).credits).toHaveLength(2);
  });

  it("skips the credits files midweek unless a new title needs them", async () => {
    await addMovie("200", "tt2");
    expect((await updateImdbData(MONDAY)).credited).toBeNull();
    expect(requested).toEqual(["title.ratings"]);

    await addMovie("100", "tt1", MONDAY);
    expect((await updateImdbData(MONDAY)).credited).toBe(1);
  });

  it("reads the credits files midweek when saved credits don't say who they're for", async () => {
    const id = await addMovie("100", "tt1");
    await prisma.credit.create({ data: { mediaItemId: id, kind: "CAST", name: "An Actor", position: 1 } });

    expect((await updateImdbData(MONDAY)).credited).toBe(1);
    expect((await updateImdbData(MONDAY)).credited).toBeNull();

    expect((await readMovie(id)).credits.map(({ personId }) => personId)).toEqual(["nm1", "nm2"]);
  });

  it("looks up a missing IMDb id on TMDB first", async () => {
    const id = await addMovie("100", null);
    tmdbResponse = () => Response.json({ id: 100, title: "Found", external_ids: { imdb_id: "tt1" } });

    const summary = await updateImdbData(SUNDAY);

    expect(summary.linked).toBe(1);
    expect(await readMovie(id)).toMatchObject({ imdbId: "tt1", imdbRating: 8.5 });
  });

  it("goes on past a title TMDB can't answer for", async () => {
    await addMovie("404", null, MONDAY);
    const id = await addMovie("100", null);
    tmdbResponse = (path) =>
      path.includes("404")
        ? new Response(null, { status: 500 })
        : Response.json({ id: 100, title: "Found", external_ids: { imdb_id: "tt1" } });

    expect((await updateImdbData(SUNDAY)).linked).toBe(1);
    expect((await readMovie(id)).imdbId).toBe("tt1");
  });

  it("stops asking TMDB after three failures in a row", async () => {
    for (const externalId of ["1", "2", "3", "4", "5"]) await addMovie(externalId, null);
    const lookup = vi.fn(() => new Response(null, { status: 500 }));
    tmdbResponse = lookup;

    await updateImdbData(SUNDAY);

    expect(lookup).toHaveBeenCalledTimes(3);
  });

  it("saves the series of movies that were never looked up, once", async () => {
    const id = await addMovie("100", "tt1");
    const lookup = vi.fn(() =>
      Response.json({ id: 100, title: "Aliens", belongs_to_collection: { name: "Alien Collection" } }),
    );
    tmdbResponse = lookup;

    const summary = await updateImdbData(MONDAY);
    await updateImdbData(MONDAY);

    expect(await readMovie(id)).toMatchObject({ seriesName: "Alien", imdbId: "tt1" });
    expect(summary.linked).toBe(0);
    expect(lookup).toHaveBeenCalledTimes(1);
  });

  it("still updates linked titles while TMDB is down", async () => {
    await addMovie("999", null);
    await addMovie("100", "tt1");

    expect(await updateImdbData(SUNDAY)).toEqual({ linked: 0, rated: 1, credited: 1 });
  });

  it("downloads nothing for an empty collection", async () => {
    expect(await updateImdbData(SUNDAY)).toEqual({ linked: 0, rated: 0, credited: null });
    expect(requested).toEqual([]);
  });
});

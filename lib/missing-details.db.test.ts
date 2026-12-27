import type { Prisma } from "@prisma/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fillMissingDetails, isDueToday } from "@/lib/missing-details";
import { prisma } from "@/lib/prisma";

const ISBN = "9780345275608";
const ADDED = new Date("2026-01-01T22:00:00Z");
const GAME = { source: "RAWG", mediaType: "GAME", externalId: "7613", title: "Rare Replay" } as const;

let verseDbStatus: number;
let asked: string[];
let rawgGame: { name: string; description_raw: string; released?: string };

const igdbGame = {
  name: "Rare Replay",
  cover: { image_id: "rare" },
  first_release_date: Date.UTC(2015, 7, 4) / 1000,
  summary: "Thirty games in one.",
  genres: [{ name: "Platform" }, { name: "Role-playing (RPG)" }],
};

const answers: Record<string, () => Response> = {
  "openlibrary.org": () =>
    Response.json({
      [`ISBN:${ISBN}`]: {
        key: "/books/OL1M",
        title: "From Open Library",
        publish_date: "2025",
        publishers: [{ name: "Scholastic, Incorporated" }],
        pagination: "160",
      },
    }),
  "www.googleapis.com": () =>
    Response.json({
      items: [{ volumeInfo: { title: "x", description: "Green slime.", industryIdentifiers: [{ identifier: ISBN }] } }],
    }),
  "versedb.com": () =>
    Response.json(
      { data: { id: 9, issue_number: "2", cover_url: "https://media.versedb.com/cover.webp", series: { name: "x" } } },
      { status: verseDbStatus },
    ),
  "api.rawg.io": () => Response.json({ id: 7613, ...rawgGame }),
  "id.twitch.tv": () => Response.json({ access_token: "token", expires_in: 5_000_000 }),
  "api.igdb.com": () => Response.json([igdbGame]),
  "api.themoviedb.org": () =>
    Response.json({
      id: 603,
      title: "The Matrix",
      release_date: "1999-03-31",
      first_air_date: "1999-03-31",
      poster_path: "/matrix.jpg",
      overview: "Wake up.",
      genres: [{ id: 1, name: "Action" }],
    }),
};

async function addTitle(fields: Partial<Prisma.MediaItemCreateInput>, barcode: string | null = null) {
  const user = await prisma.user.upsert({
    where: { email: "collector@example.com" },
    update: {},
    create: { email: "collector@example.com", passwordHash: "unused" },
  });
  const item = await prisma.mediaItem.create({
    data: {
      source: "OPENLIBRARY",
      mediaType: "COMIC",
      externalId: "OL1M",
      title: "Monster Blood",
      createdAt: ADDED,
      updatedAt: ADDED,
      ...fields,
      progress: { create: { userId: user.id, copies: { create: { barcode } } } },
    },
  });
  return item.id;
}
const stored = (id: string) => prisma.mediaItem.findUnique({ where: { id } });

beforeEach(() => {
  verseDbStatus = 200;
  asked = [];
  rawgGame = { name: "Rare Replay", description_raw: "" };
  vi.stubEnv("RAWG_API_KEY", "rawg-key");
  vi.stubEnv("TMDB_API_KEY", "tmdb-key");
  vi.stubEnv("IGDB_CLIENT_ID", "id");
  vi.stubEnv("IGDB_CLIENT_SECRET", "secret");
  vi.stubEnv("GOOGLE_BOOKS_API_KEY", "google-key");
  vi.stubEnv("VERSEDB_API_KEY", "versedb-key");
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const { hostname } = new URL(input);
    asked.push(hostname);
    return answers[hostname]!();
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("fillMissingDetails", () => {
  it("fills a comic's blanks from each source that knows its ISBN, and changes nothing else", async () => {
    const id = await addTitle({ isbn: ISBN, creator: "R. L. Stine", genres: ["Horror"] });

    const summary = await fillMissingDetails(ADDED);

    expect(summary).toEqual({ checked: 1, updated: 1 });
    expect(await stored(id)).toMatchObject({
      title: "Monster Blood",
      creator: "R. L. Stine",
      genres: ["Horror"],
      overview: "Green slime.",
      coverUrl: "https://media.versedb.com/cover.webp",
      releaseDate: new Date("2025-01-01"),
      updatedAt: ADDED,
    });
  });

  it("adds every author and the subtitle to a book saved before they were kept, only once", async () => {
    const names = { authors: [{ name: "R. L. Stine" }, { name: "A. Coauthor" }], subtitle: "They slither, they slide, and they are coming for you" };
    vi.stubGlobal("fetch", async () => Response.json({ [`ISBN:${ISBN}`]: { key: "/books/OL1M", title: "Go Eat Worms!", ...names } }));
    const complete = { releaseDate: ADDED, coverUrl: "x", overview: "x", genres: ["x"], creator: "R. L. Stine" };
    const id = await addTitle({ mediaType: "BOOK", isbn: ISBN, ...complete });
    const notDue = new Date("2026-01-10");

    expect(await fillMissingDetails(notDue)).toEqual({ checked: 1, updated: 1 });
    expect(await stored(id)).toMatchObject({ authors: ["R. L. Stine", "A. Coauthor"], subtitle: names.subtitle, title: "Monster Blood" });
    expect(await fillMissingDetails(notDue)).toEqual({ checked: 0, updated: 0 });
  });

  it("asks only once about a book whose authors no source lists", async () => {
    const id = await addTitle({ mediaType: "BOOK", isbn: ISBN, creator: "R. L. Stine", releaseDate: ADDED, coverUrl: "x", overview: "x", genres: ["x"] });

    await fillMissingDetails(new Date("2026-01-10"));

    expect(await stored(id)).toMatchObject({ authors: ["R. L. Stine"], subtitle: null });
  });

  it("asks the next source for a plot when the first only has release history", async () => {
    rawgGame = { name: "Rare Replay", description_raw: "Rare Replay is a game compilation developed by Rare." };
    const id = await addTitle(GAME);

    await fillMissingDetails(ADDED);

    expect(await stored(id)).toMatchObject({ overview: "Thirty games in one." });
  });

  it("adds how a comic was published, whatever day it is, and only once", async () => {
    const complete = { releaseDate: ADDED, coverUrl: "x", overview: "x", genres: ["x"], creator: "x" };
    const comic = { create: { seriesName: "Monster Blood" } };
    const id = await addTitle({ isbn: ISBN, ...complete, comic });
    const notDue = new Date("2026-01-10");

    expect(await fillMissingDetails(notDue)).toEqual({ checked: 1, updated: 1 });
    expect(await prisma.comicDetail.findUnique({ where: { mediaItemId: id } })).toMatchObject({
      seriesName: "Monster Blood",
      publisher: "Scholastic",
      pageCount: 160,
    });
    expect(await stored(id)).toMatchObject({ overview: "x", updatedAt: ADDED });
    expect(await fillMissingDetails(notDue)).toEqual({ checked: 0, updated: 0 });
  });

  it("counts a manga's released volumes, and checks again only while the series may grow", async () => {
    let released = 2;
    const volume = (id: number) => ({ id, issue_number: String(id), release_date: "2020-04-14" });
    vi.stubGlobal("fetch", async (input: string | URL) => {
      const { pathname } = new URL(input);
      if (pathname.endsWith("/series/7/issues")) return Response.json({ data: Array.from({ length: released }, (_, index) => volume(index + 1)) });
      if (pathname.endsWith("/series/7")) return Response.json({ data: { id: 7, name: "Naruto", status: "Ongoing" } });
      return Response.json({ data: volume(1) });
    });
    const complete = { releaseDate: ADDED, coverUrl: "x", overview: "x", genres: ["x"], creator: "x" };
    const comic = { create: { seriesName: "Naruto", firstVolumeDate: ADDED } };
    const id = await addTitle({ source: "VERSEDB", mediaType: "MANGA", externalId: "7", ...complete, comic });
    const volumeCount = async () => (await prisma.comicDetail.findUnique({ where: { mediaItemId: id } }))?.volumeCount;
    const notDue = new Date("2026-01-10");
    const due = new Date("2026-01-31T13:00:00Z");

    expect(await fillMissingDetails(notDue)).toEqual({ checked: 1, updated: 1 });
    expect(await volumeCount()).toBe(2);

    released = 3;
    expect(await fillMissingDetails(notDue)).toEqual({ checked: 0, updated: 0 });
    await fillMissingDetails(due);
    expect(await volumeCount()).toBe(3);

    await prisma.comicDetail.update({ where: { mediaItemId: id }, data: { seriesStatus: "Completed" } });
    expect(await fillMissingDetails(due)).toEqual({ checked: 0, updated: 0 });
    expect(await stored(id)).toMatchObject({ overview: "x", updatedAt: ADDED });
  });

  it("uses the ISBN scanned on a copy when the title has none", async () => {
    const id = await addTitle({ mediaType: "BOOK", externalId: "OL1W" }, ISBN);

    await fillMissingDetails(ADDED);

    expect(await stored(id)).toMatchObject({ overview: "Green slime." });
  });

  it("leaves complete titles, and those not due, alone", async () => {
    const complete = { releaseDate: ADDED, coverUrl: "x", overview: "x", genres: ["x"], creator: "x" };
    await addTitle({ isbn: ISBN, ...complete });

    expect(await fillMissingDetails(ADDED)).toEqual({ checked: 0, updated: 0 });

    await prisma.mediaItem.updateMany({ data: { overview: null } });

    expect(await fillMissingDetails(new Date("2026-01-10"))).toEqual({ checked: 0, updated: 0 });
    expect(asked).toEqual([]);
  });

  it("fills a game's plot and genres from IGDB when RAWG has none, under RAWG's genre names", async () => {
    const id = await addTitle({ ...GAME, coverUrl: "https://example.com/box.jpg" });

    await fillMissingDetails(ADDED);

    expect(await stored(id)).toMatchObject({
      overview: "Thirty games in one.",
      genres: ["Platformer", "RPG"],
      coverUrl: "https://example.com/box.jpg",
    });
  });

  it("doesn't give one version of a game the plot it shares with another", async () => {
    rawgGame = { name: "Pokémon Sword and Shield", description_raw: "Choose Sword or Shield." };
    const id = await addTitle({ ...GAME, externalId: "7613:sword", title: "Pokémon Sword", genres: ["RPG"] });

    await fillMissingDetails(ADDED);

    expect(await stored(id)).toMatchObject({ title: "Pokémon Sword", overview: null, genres: ["RPG"] });
  });

  it("fills a Japanese release only with its own details, never the American box", async () => {
    const earthBound = {
      id: 2899,
      name: "EarthBound",
      cover: { image_id: "american" },
      summary: "EarthBound is an RPG. Ness leaves home.",
      genres: [{ name: "Role-playing (RPG)" }],
      game_localizations: [{ name: "Mother 2 ギーグの逆襲", region: 3 }],
    };
    vi.spyOn(answers, "api.igdb.com").mockImplementation(() => Response.json([earthBound]));
    const id = await addTitle({ source: "IGDB", mediaType: "GAME", externalId: "2899:japan", title: "Mother 2" });

    await fillMissingDetails(ADDED);

    expect(await stored(id)).toMatchObject({ title: "Mother 2", coverUrl: null, overview: "Ness leaves home.", genres: ["RPG"] });
  });

  it("fills a movie's cover, plot and genres from TMDB", async () => {
    const id = await addTitle({ source: "TMDB", mediaType: "MOVIE", externalId: "603", title: "The Matrix" });

    await fillMissingDetails(ADDED);

    expect(await stored(id)).toMatchObject({
      coverUrl: expect.stringContaining("/matrix.jpg"),
      overview: "Wake up.",
      genres: ["Action"],
    });
  });

  it("looks up a game missing only its release date, and changes nothing else", async () => {
    const details = { coverUrl: "x", overview: "x", genres: ["x"], updatedAt: ADDED };
    const id = await addTitle({ ...GAME, ...details });

    expect(await fillMissingDetails(ADDED)).toEqual({ checked: 1, updated: 1 });

    expect(await stored(id)).toMatchObject({ ...details, releaseDate: new Date("2015-08-04") });
  });

  it("prefers RAWG's release date to IGDB's", async () => {
    rawgGame = { ...rawgGame, released: "2015-08-05" };
    const id = await addTitle({ ...GAME, coverUrl: "x", overview: "x", genres: ["x"] });

    await fillMissingDetails(ADDED);

    expect(await stored(id)).toMatchObject({ releaseDate: new Date("2015-08-05") });
  });

  it("leaves a release date blank when IGDB has several games with the title", async () => {
    const remake = { ...igdbGame, first_release_date: Date.UTC(2023, 0, 1) / 1000 };
    vi.spyOn(answers, "api.igdb.com").mockImplementation(() => Response.json([igdbGame, remake]));
    const id = await addTitle({ ...GAME, coverUrl: "x", overview: "x", genres: ["x"] });

    expect(await fillMissingDetails(ADDED)).toEqual({ checked: 1, updated: 0 });

    expect(await stored(id)).toMatchObject({ releaseDate: null });
  });

  it.each(["MOVIE", "TV"] as const)("looks up a %s missing only its release date", async (mediaType) => {
    const id = await addTitle({ source: "TMDB", mediaType, externalId: "603", coverUrl: "x", overview: "x", genres: ["x"] });

    await fillMissingDetails(ADDED);

    expect(await stored(id)).toMatchObject({ overview: "x", releaseDate: new Date("1999-03-31") });
  });

  it("leaves a movie alone when only its creator is missing", async () => {
    const details = { releaseDate: ADDED, coverUrl: "x", overview: "x", genres: ["x"], language: "en" };
    await addTitle({ source: "TMDB", mediaType: "MOVIE", externalId: "603", ...details });

    expect(await fillMissingDetails(ADDED)).toEqual({ checked: 0, updated: 0 });
  });

  const SCREEN = { source: "TMDB", externalId: "603", releaseDate: ADDED, coverUrl: "x", overview: "x", genres: ["x"] } as const;
  const NOT_DUE = new Date("2026-01-10");

  it("gives a movie saved before its studio and duration were kept both, without waiting for its day", async () => {
    vi.spyOn(answers, "api.themoviedb.org").mockImplementation(() =>
      Response.json({ id: 603, title: "x", original_language: "en", runtime: 136, production_companies: [{ name: "Warner Bros." }] }),
    );
    const id = await addTitle({ ...SCREEN, genres: ["x"], mediaType: "MOVIE" });

    expect(await fillMissingDetails(NOT_DUE)).toEqual({ checked: 1, updated: 1 });

    expect(await stored(id)).toMatchObject({ runtimeMinutes: 136, studios: ["Warner Bros."], overview: "x", updatedAt: ADDED });
    expect(await fillMissingDetails(NOT_DUE)).toEqual({ checked: 0, updated: 0 });
  });

  it("notices on a show's day that it has ended", async () => {
    vi.spyOn(answers, "api.themoviedb.org").mockImplementation(() =>
      Response.json({ id: 603, name: "x", original_language: "en", status: "Ended" }),
    );
    const id = await addTitle({ ...SCREEN, genres: ["x"], mediaType: "TV", language: "en", showStatus: "Returning" });

    expect(await fillMissingDetails(NOT_DUE)).toEqual({ checked: 0, updated: 0 });
    await fillMissingDetails(new Date("2026-01-31T13:00:00Z"));

    expect(await stored(id)).toMatchObject({ showStatus: "Ended" });
  });

  it("fills hundreds of movies and shows in one run, and other titles after them", async () => {
    const user = await prisma.user.create({ data: { email: "many@example.com", passwordHash: "unused" } });
    const movies = Array.from({ length: 45 }, (_, index) => ({ ...SCREEN, genres: ["x"], id: `movie-${index}`, externalId: String(index), title: "x", mediaType: "MOVIE" as const, createdAt: ADDED }));
    await prisma.mediaItem.createMany({ data: movies });
    await prisma.userMediaProgress.createMany({ data: movies.map(({ id }) => ({ userId: user.id, mediaItemId: id })) });
    await addTitle(GAME);
    vi.stubGlobal("fetch", async (input: string | URL) => {
      const { hostname, pathname } = new URL(input);
      asked.push(hostname);
      if (hostname !== "api.themoviedb.org") return answers[hostname]!();
      return Response.json({ id: Number(pathname.split("/").at(-1)), title: "x", original_language: "en" });
    });

    expect(await fillMissingDetails(ADDED)).toEqual({ checked: 46, updated: 46 });

    expect(asked.lastIndexOf("api.themoviedb.org")).toBeLessThan(asked.indexOf("api.rawg.io"));
    expect(await prisma.mediaItem.count({ where: { mediaType: "MOVIE", language: "en" } })).toBe(45);
  });

  it("still fills other titles when TMDB is down", async () => {
    vi.spyOn(answers, "api.themoviedb.org").mockImplementation(() => new Response(null, { status: 503 }));
    await addTitle({ ...SCREEN, genres: ["x"], mediaType: "MOVIE" });
    const gameId = await addTitle(GAME);

    expect(await fillMissingDetails(ADDED)).toEqual({ checked: 1, updated: 1 });

    expect(await stored(gameId)).toMatchObject({ overview: "Thirty games in one." });
  });

  it("leaves an item added by hand alone, even with a barcode scanned", async () => {
    const id = await addTitle({ source: "MANUAL", mediaType: "BOOK" }, ISBN);
    const before = await stored(id);

    expect(await fillMissingDetails(ADDED)).toEqual({ checked: 0, updated: 0 });
    expect(asked).toEqual([]);
    expect(await stored(id)).toEqual(before);
  });

  it("stops in time for the run to finish, however many titles are left", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: ADDED });
    const answer = fetch;
    vi.stubGlobal("fetch", async (...request: Parameters<typeof fetch>) => {
      vi.setSystemTime(ADDED.getTime() + 5 * 60_000);
      return answer(...request);
    });
    await addTitle(GAME);
    await addTitle({ ...GAME, externalId: "7614" });

    expect(await fillMissingDetails()).toMatchObject({ checked: 1 });
  });

  it("skips the other comics, but not other titles, once VerseDB's limit is used up", async () => {
    verseDbStatus = 429;
    const minutesLater = (minutes: number) => new Date(ADDED.getTime() + minutes * 60_000);
    await addTitle({ isbn: ISBN, createdAt: minutesLater(2) });
    await addTitle({ isbn: ISBN, externalId: "OL2M", createdAt: minutesLater(1) });
    const gameId = await addTitle(GAME);

    expect(await fillMissingDetails(ADDED)).toEqual({ checked: 1, updated: 1 });
    expect(asked.filter((host) => host === "versedb.com")).toHaveLength(1);
    expect(await stored(gameId)).toMatchObject({ overview: "Thirty games in one." });
  });
});

describe("isDueToday", () => {
  it.each([
    ["2026-01-01T23:00:00Z", true],
    ["2026-01-03T00:10:00Z", true],
    ["2026-01-04T13:00:00Z", false],
    ["2026-01-31T13:59:00Z", true],
    ["2026-02-01T13:00:00Z", false],
    ["2026-03-02T13:00:00Z", true],
  ])("on %s is %s for a title added on January 1", (now, isDue) => {
    expect(isDueToday(ADDED, new Date(now))).toBe(isDue);
  });
});

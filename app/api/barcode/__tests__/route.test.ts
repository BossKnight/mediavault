import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUserId, consumeRateLimit, lookupIsbn, searchMedia, findCopies, findEntries } = vi.hoisted(() => ({
  getCurrentUserId: vi.fn(),
  consumeRateLimit: vi.fn(),
  lookupIsbn: vi.fn(),
  searchMedia: vi.fn(),
  findCopies: vi.fn(),
  findEntries: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { copy: { findMany: findCopies }, userMediaProgress: { findMany: findEntries } },
}));
vi.mock("@/lib/session", () => ({ getCurrentUserId }));
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  consumeRateLimit,
}));
vi.mock("@/lib/external-apis/openlibrary", () => ({ lookupIsbn, fetchOpenLibraryEditionRecord: async () => null }));
vi.mock("@/lib/external-apis", () => ({ searchMedia }));

import { GET } from "@/app/api/barcode/route";
import { RATE_LIMITS } from "@/lib/rate-limit";

const isbnRequest = () => new Request("http://localhost/api/barcode?code=9780261103573&type=book");
const upcRequest = (type = "movie") =>
  new Request(`http://localhost/api/barcode?code=025192354625&type=${type}`);
const upcFetch = vi.fn<typeof fetch>();

beforeEach(() => {
  getCurrentUserId.mockReset().mockResolvedValue("user-1");
  consumeRateLimit.mockReset().mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
  lookupIsbn.mockReset().mockResolvedValue(null);
  searchMedia.mockReset().mockResolvedValue([]);
  findCopies.mockReset().mockResolvedValue([]);
  findEntries.mockReset().mockResolvedValue([]);
  upcFetch.mockReset();
  vi.stubGlobal("fetch", upcFetch);
  vi.stubEnv("VERSEDB_API_KEY", "versedb-key");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("GET /api/barcode for a barcode in the vault", () => {
  it("names the copies without spending a lookup", async () => {
    const alien = { format: "DVD", edition: null, seasons: [], completeSeries: false, volumes: [] };
    findCopies.mockResolvedValue([{ ...alien, progress: { titleOverride: null, mediaItem: { title: "Alien" } } }]);

    const response = await GET(upcRequest());

    expect(await response.json()).toEqual({ results: [], ownedCopies: ["Alien (DVD)"] });
    expect(consumeRateLimit).not.toHaveBeenCalled();
    expect(upcFetch).not.toHaveBeenCalled();
  });
});

describe("GET /api/barcode for a book added by title", () => {
  it("puts the user's book before the printing it found", async () => {
    const work = {
      source: "OPENLIBRARY",
      externalId: "OL1W",
      mediaType: "BOOK",
      title: "The Hobbit",
      creator: "J.R.R. Tolkien",
      genres: [],
      releaseDate: null,
    };
    lookupIsbn.mockResolvedValue({ ...work, externalId: "OL1M", isbn: "9780261103573" });
    findEntries.mockResolvedValueOnce([{ id: "entry-1", titleOverride: null, mediaItem: work }]);

    const response = await GET(isbnRequest());

    const { results } = await response.json();
    expect(results).toMatchObject([{ externalId: "OL1W", ownedEntryId: "entry-1" }, { externalId: "OL1M" }]);
  });
});

describe("GET /api/barcode rate limiting", () => {
  it("counts books apart from discs and games, per signed-in user", async () => {
    upcFetch.mockResolvedValue(Response.json({ items: [] }));

    await GET(isbnRequest());
    await GET(upcRequest());

    expect(consumeRateLimit.mock.calls).toEqual([
      ["isbn:user-1", RATE_LIMITS.isbn],
      ["barcode:user-1", RATE_LIMITS.barcode],
    ]);
  });

  it("does not count a request it can't look up", async () => {
    const response = await GET(upcRequest("unknown"));

    expect(response.status).toBe(400);
    expect(consumeRateLimit).not.toHaveBeenCalled();
  });

  it("returns 429 with Retry-After once the user is over the limit, before any lookup", async () => {
    consumeRateLimit.mockResolvedValue({ allowed: false, retryAfterSeconds: 900 });

    const response = await GET(isbnRequest());

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("900");
    expect(lookupIsbn).not.toHaveBeenCalled();
  });

  it("checks auth before spending any rate limit", async () => {
    getCurrentUserId.mockResolvedValue(null);

    const response = await GET(isbnRequest());

    expect(response.status).toBe(401);
    expect(consumeRateLimit).not.toHaveBeenCalled();
  });
});

describe("GET /api/barcode disc and game lookups", () => {
  it("searches for the product's name in the chosen type", async () => {
    upcFetch.mockResolvedValue(Response.json({ items: [{ title: "Alien" }] }));
    searchMedia.mockResolvedValue([{ title: "Alien" }]);

    const response = await GET(upcRequest());

    expect(searchMedia).toHaveBeenCalledWith("Alien", "MOVIE");
    expect(await response.json()).toEqual({ results: [{ title: "Alien" }] });
  });

  it("passes on the platform in a game's product name, so its version comes first", async () => {
    upcFetch.mockResolvedValue(Response.json({ items: [{ title: "Wheel of Fortune - PlayStation 2" }] }));

    await GET(new Request(upcRequest().url.replace("type=movie", "type=game")));

    expect(searchMedia).toHaveBeenCalledWith("Wheel of Fortune", "GAME", "PS2");
  });

  describe("for a game", () => {
    const MILLIONAIRE = "Who Wants to Be a Millionaire";
    const version = (title: string, year: number, platform: string) => ({
      title,
      releaseDate: `${year}-06-01`,
      availablePlatforms: [platform],
    });
    const newEdition = version(`${MILLIONAIRE}: New Edition`, 2021, "PS5");
    const firstEdition = version(`${MILLIONAIRE}: 1st Edition`, 2007, "Wii");

    it.each([
      ["is sure of the only version the name fits", `${MILLIONAIRE}? - New Edition - PlayStation 5`, [newEdition, firstEdition], "PS5", true],
      ["isn't sure when the name leaves the version out", `${MILLIONAIRE}? Edition - PlayStation 5`, [newEdition, firstEdition], "PS5", false],
      ["isn't sure of a game on another platform", `${MILLIONAIRE}: 1st Edition - PlayStation 5`, [firstEdition], "PS5", false],
      ["isn't sure when several share the title", MILLIONAIRE, [version(MILLIONAIRE, 1999, "PC"), version(MILLIONAIRE, 2020, "PS4")], null, false],
    ])("%s", async (_case, productName, results, platform, isCertain) => {
      upcFetch.mockResolvedValue(Response.json({ items: [{ title: productName }] }));
      searchMedia.mockResolvedValue(results);

      const response = await GET(upcRequest("game"));

      expect(await response.json()).toMatchObject({ results, game: { platform, isCertain } });
    });
  });

  it.each([
    ["daily", { code: "EXCEED_LIMIT" }, "0", /run out for today/],
    ["per-minute", { code: "TOO_FAST" }, "0", /Wait a minute/],
    ["daily, without a code,", {}, "0", /run out for today/],
    ["per-minute, without a code,", {}, "57", /Wait a minute/],
  ])("explains when UPCitemdb's %s limit is hit", async (_limit, body, remaining, message) => {
    upcFetch.mockResolvedValue(
      Response.json(body, { status: 429, headers: { "X-RateLimit-Remaining": remaining } }),
    );

    const response = await GET(upcRequest());

    expect(response.status).toBe(429);
    expect((await response.json()).error).toMatch(message);
  });

  it.each([
    ["too short", "02519235462", "movie"],
    ["with a misread digit", "025192354626", "game"],
    ["too short for a comic", "7619413417", "comic"],
  ])("refuses a barcode %s without spending a lookup", async (_problem, code, type) => {
    const response = await GET(new Request(`http://localhost/api/barcode?code=${code}&type=${type}`));

    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/isn't a complete barcode/);
    expect(consumeRateLimit).not.toHaveBeenCalled();
    expect(upcFetch).not.toHaveBeenCalled();
  });

  it("returns 502 when UPCitemdb is down", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    upcFetch.mockResolvedValue(new Response("", { status: 500 }));

    const response = await GET(upcRequest());

    expect(response.status).toBe(502);
  });
});

describe("GET /api/barcode comic lookups", () => {
  const comicRequest = (code: string) =>
    new Request(`http://localhost/api/barcode?code=${code}&type=comic`);
  const requestedPath = () => new URL(String(upcFetch.mock.calls[0]?.[0])).pathname;

  it("looks up the code itself, without a scanner's leading zero", async () => {
    upcFetch.mockResolvedValue(
      Response.json({ data: { id: 7, issue_number: "50", series: { name: "Nightwing" } } }),
    );

    const response = await GET(comicRequest("076194134174305011"));

    expect(requestedPath()).toBe("/api/v1/lookup/upc/76194134174305011");
    expect((await response.json()).results).toMatchObject([{ title: "Nightwing #50", mediaType: "COMIC" }]);
    expect(consumeRateLimit).toHaveBeenCalledWith("comic:user-1", RATE_LIMITS.comic);
  });

  it("returns every issue sharing an older barcode", async () => {
    const matches = [
      { issue_id: 1, series_name: "Batman", issue_number: "428" },
      { issue_id: 2, series_name: "Batman", issue_number: "429" },
    ];
    upcFetch.mockResolvedValue(Response.json({ matches }, { status: 409 }));

    const response = await GET(comicRequest("07098930430728"));

    expect((await response.json()).results).toMatchObject([{ title: "Batman #428" }, { title: "Batman #429" }]);
  });

  it("files an Open Library book as a comic when VerseDB lacks its ISBN", async () => {
    upcFetch.mockResolvedValue(Response.json({ message: "No issue found" }, { status: 404 }));
    lookupIsbn.mockResolvedValue({ title: "Fun Home", mediaType: "BOOK" });

    const response = await GET(comicRequest("9780618871711"));

    expect(requestedPath()).toBe("/api/v1/lookup/isbn/9780618871711");
    expect(await response.json()).toEqual({ results: [{ title: "Fun Home", mediaType: "COMIC" }] });
  });

  it.each([
    ["a few minutes", "90", /Wait about 2 minutes,/],
    ["a minute", "20", /Wait about 1 minute,/],
    ["hours", "18000", /Wait about 5 hours,/],
    ["an unknown time", null, /Wait a while,/],
  ])("says to wait %s when VerseDB's limit is hit", async (_wait, retryAfter, message) => {
    const headers = retryAfter ? { "Retry-After": retryAfter } : undefined;
    upcFetch.mockResolvedValue(new Response("{}", { status: 429, headers }));

    const response = await GET(comicRequest("76194134174305011"));

    expect(response.status).toBe(429);
    expect((await response.json()).error).toMatch(message);
  });
});

describe("GET /api/barcode for older books", () => {
  const bookRequest = (code: string) =>
    new Request(`http://localhost/api/barcode?code=${encodeURIComponent(code)}&type=book`);

  it("looks up the ISBN an older paperback's barcode stands for", async () => {
    lookupIsbn.mockResolvedValue({ title: "Nemesis" });

    const response = await GET(bookRequest("007678300595228628"));

    expect(lookupIsbn.mock.calls.map(([isbn]) => isbn)).toEqual(["9780553286281"]);
    expect(await response.json()).toEqual({ results: [{ title: "Nemesis", knownFormat: "Mass Market Paperback" }] });
  });

  it("returns every book found when a publisher has several prefixes", async () => {
    lookupIsbn.mockImplementation(async (isbn: string) => ({ title: isbn }));

    const response = await GET(bookRequest("03714500799134500"));

    expect((await response.json()).results).toHaveLength(2);
  });

  it.each(["425-01560-2", "0-425-01560-2"])("accepts the number printed inside a book, %s", async (printed) => {
    await GET(bookRequest(printed));

    expect(lookupIsbn.mock.calls.map(([isbn]) => isbn)).toEqual(["0425015602"]);
  });

  it("says what to do with a barcode that can't name a book, without a lookup", async () => {
    const response = await GET(bookRequest("076783005990"));

    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/5 small digits/);
    expect(consumeRateLimit).not.toHaveBeenCalled();
    expect(upcFetch).not.toHaveBeenCalled();
  });
});

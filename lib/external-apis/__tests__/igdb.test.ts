import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lookupMediaDetails } from "@/lib/external-apis";

const game = (name: string, year: number, image_id: string, otherNames: string[] = []) => ({
  name,
  first_release_date: Date.UTC(year, 5, 1) / 1000,
  alternative_names: otherNames.map((other) => ({ name: other })),
  cover: { image_id },
});
const coverOf = (imageId: string) => `https://images.igdb.com/igdb/image/upload/t_1080p/${imageId}.jpg`;
const PROMO_ART = "https://media.rawg.io/media/games/1/a.jpg";

let rawgGame: { name: string; released: string | null };
let answerIgdb: () => Response;
let queries: string[];
let tokensAsked: number;

async function fetchStub(input: string | URL, init?: RequestInit): Promise<Response> {
  const { hostname } = new URL(input);
  if (hostname === "id.twitch.tv") {
    tokensAsked += 1;
    return Response.json({ access_token: "token", expires_in: 5_000_000 });
  }
  if (hostname === "api.igdb.com") {
    queries.push(String(init?.body));
    return answerIgdb();
  }
  return Response.json({ id: 1, background_image: PROMO_ART, ...rawgGame });
}

const findCover = async () =>
  (await lookupMediaDetails({ source: "RAWG", externalId: "1", mediaType: "GAME" }))?.coverUrl;

beforeEach(() => {
  rawgGame = { name: "Halo 3", released: "2007-09-25" };
  answerIgdb = () => Response.json([game("Halo 3: ODST", 2009, "odst"), game("Halo 3", 2007, "halo3")]);
  queries = [];
  tokensAsked = 0;
  vi.stubGlobal("fetch", fetchStub);
  vi.stubEnv("RAWG_API_KEY", "rawg-key");
  vi.stubEnv("IGDB_CLIENT_ID", "id");
  vi.stubEnv("IGDB_CLIENT_SECRET", "secret");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("a game's box cover", () => {
  it("comes from the IGDB game with the same title", async () => {
    expect(await findCover()).toBe(coverOf("halo3"));
  });

  it("is told apart by year when a reboot shares the title", async () => {
    rawgGame = { name: "DOOM (2016)", released: "2016-05-13" };
    answerIgdb = () => Response.json([game("Doom", 1993, "old"), game("Doom", 2016, "new")]);

    expect(await findCover()).toBe(coverOf("new"));
    expect(queries[0]).toContain('search "DOOM"');
  });

  it("can match another name the game goes by", async () => {
    rawgGame = { name: "Resident Evil: Code Veronica X", released: "2001-08-22" };
    answerIgdb = () => Response.json([game("Biohazard", 2000, "code", ["Resident Evil Code: Veronica X"])]);

    expect(await findCover()).toBe(coverOf("code"));
  });

  it.each([
    ["no title matches", [game("Halo Wars", 2009, "wars")]],
    ["several share the title and no year fits", [game("Halo 3", 1990, "a"), game("Halo 3", 1995, "b")]],
    ["nothing is found", []],
  ])("stays RAWG's art when %s", async (_case, games) => {
    answerIgdb = () => Response.json(games);

    expect(await findCover()).toBe(PROMO_ART);
  });

  it("stays RAWG's art when IGDB is down", async () => {
    answerIgdb = () => new Response(null, { status: 503 });

    expect(await findCover()).toBe(PROMO_ART);
  });

  it("isn't looked for without keys", async () => {
    vi.stubEnv("IGDB_CLIENT_SECRET", "");

    expect(await findCover()).toBe(PROMO_ART);
    expect(queries).toEqual([]);
  });

  it("is asked for again after a pause when requests come too fast", async () => {
    vi.useFakeTimers();
    const answers = [new Response(null, { status: 429 }), Response.json([game("Halo 3", 2007, "halo3")])];
    answerIgdb = () => answers.shift() ?? new Response(null, { status: 500 });

    const cover = findCover();
    await vi.advanceTimersByTimeAsync(1000);

    expect(await cover).toBe(coverOf("halo3"));
  });

  it("asks for a new token only after IGDB refuses the old one", async () => {
    answerIgdb = () => new Response(null, { status: 401 });
    await findCover();
    tokensAsked = 0;
    answerIgdb = () => Response.json([]);

    await findCover();
    await findCover();

    expect(tokensAsked).toBe(1);
  });

  it("keeps quotes in a title from changing the query", async () => {
    rawgGame = { name: 'The "Best" Game\\', released: null };

    await findCover();

    expect(queries[0]).toMatch(/^search "The {2}Best {2}Game "; fields/);
  });
});

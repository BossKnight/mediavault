import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lookupMediaDetails, searchMedia } from "@/lib/external-apis";
import { matchTitle } from "@/lib/import/match-title";

const PROMO_ART = "https://media.rawg.io/media/games/1/a.jpg";
const coverOf = (imageId: string) => `https://images.igdb.com/igdb/image/upload/t_1080p/${imageId}.jpg`;
const seconds = (date: string) => Date.parse(date) / 1000;

const rawgGame = (id: number, name: string, released: string | null, platforms: string[]) => ({
  id,
  name,
  released,
  background_image: PROMO_ART,
  platforms: platforms.map((platform) => ({ platform: { name: platform } })),
});
const igdbGame = (id: number, name: string, date: string, platforms: string[], fields = {}) => ({
  id,
  name,
  first_release_date: seconds(date),
  cover: { image_id: `co${id}` },
  platforms: platforms.map((platform) => ({ name: platform })),
  ...fields,
});

// As IGDB lists them.
const EARTHBOUND = igdbGame(2899, "EarthBound", "1994-08-27", ["Super Nintendo Entertainment System", "Super Famicom", "Wii U"], {
  summary: "EarthBound is an RPG. Ness leaves home to fight Giygas.",
  release_dates: [
    { date: seconds("1994-08-27"), platform: { name: "Super Famicom" }, release_region: 5 },
    { date: seconds("1995-06-05"), platform: { name: "Super Nintendo Entertainment System" }, release_region: 2 },
    { date: seconds("2013-03-20"), platform: { name: "Wii U" }, release_region: 5 },
  ],
  game_localizations: [
    { name: "Mother 2 ギーグの逆襲", region: 3, cover: { image_id: "cocae4" } },
    { region: 4, cover: { image_id: "co71qz" } },
  ],
  involved_companies: [{ developer: false, company: { name: "Nintendo" } }, { developer: true, company: { name: "Ape" } }],
  age_ratings: [{ organization: { name: "ESRB" }, rating_category: { rating: "T" } }],
});
const EARTHBOUND_BEGINNINGS = igdbGame(11191, "EarthBound Beginnings", "2015-06-14", ["Wii U", "Nintendo Entertainment System"], {
  release_dates: [{ date: seconds("2015-06-14"), platform: { name: "Wii U" }, release_region: 2 }],
  game_localizations: [{ name: "Mother", region: 3, cover: { image_id: "coaxqx" } }],
});
const HOLIDAY_GOLF = igdbGame(78687, "Outlaw Golf: Holiday Golf", "2002-12-12", ["Xbox"]);

let rawgResults: ReturnType<typeof rawgGame>[];
let igdbByName: ReturnType<typeof igdbGame>[];
let igdbByOtherName: ReturnType<typeof igdbGame>[];
let igdbStatus: number;
let otherNamesStatus: number;
let queries: string[];

async function fetchStub(input: string | URL, init?: RequestInit): Promise<Response> {
  const { hostname, pathname } = new URL(input);
  if (hostname === "id.twitch.tv") return Response.json({ access_token: "token", expires_in: 5_000_000 });
  if (hostname !== "api.igdb.com") return Response.json({ results: rawgResults });
  queries.push(String(init?.body));
  if (pathname === "/v4/games") return Response.json(igdbByName, { status: igdbStatus });
  const answers = [{ name: "game_localizations", result: igdbByOtherName.map((game) => ({ id: 1, game })) }, { name: "alternative_names" }];
  return Response.json(answers, { status: otherNamesStatus });
}

const search = (query: string, platform?: string) => searchMedia(query, "GAME", platform);
const lookUp = (externalId: string) => lookupMediaDetails({ source: "IGDB", externalId, mediaType: "GAME" });

beforeEach(() => {
  rawgResults = [];
  igdbByName = [];
  igdbByOtherName = [];
  igdbStatus = 200;
  otherNamesStatus = 200;
  queries = [];
  vi.stubGlobal("fetch", fetchStub);
  vi.stubEnv("RAWG_API_KEY", "rawg-key");
  vi.stubEnv("IGDB_CLIENT_ID", "id");
  vi.stubEnv("IGDB_CLIENT_SECRET", "secret");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("searching for a Japanese title", () => {
  beforeEach(() => {
    rawgResults = [rawgGame(1, "EarthBound", "1994-08-27", ["SNES", "Wii U"])];
    igdbByOtherName = [EARTHBOUND];
  });

  it.each(["Mother 2", "MOTHER2", "ＭＯＴＨＥＲ２", "Mother 2 ギーグの逆襲"])("lists the Japanese release first for %s", async (query) => {
    const results = await search(query);

    expect(results).toMatchObject([
      {
        source: "IGDB",
        externalId: "2899:japan",
        title: "Mother 2",
        releaseDate: "1994-08-27",
        coverUrl: coverOf("cocae4"),
        availablePlatforms: ["Super Famicom", "Wii U"],
      },
      { source: "RAWG", externalId: "1", title: "EarthBound", coverUrl: coverOf("co2899") },
    ]);
    expect(queries.find((sent) => sent.startsWith("query"))).toMatch(/name ~ "mother 2/i);
  });

  it("lists only the Western release when that is what was searched for", async () => {
    expect((await search("EarthBound")).map(({ title }) => title)).toEqual(["EarthBound"]);
  });

  it("offers the Famicom for a release IGDB has no Japanese date for", async () => {
    igdbByOtherName = [EARTHBOUND_BEGINNINGS];

    const [mother] = await search("Mother");

    expect(mother).toMatchObject({ title: "Mother", releaseDate: null, availablePlatforms: ["Wii U", "Famicom"] });
  });

  it.each([
    ["Mother", "Famicom", "11191:japan"],
    ["Mother 2", "Super Famicom", "2899:japan"],
  ])("lets an import settle on %s for the %s", async (title, format, externalId) => {
    rawgResults = [rawgGame(9, "Mother", "2017-01-01", ["PC"])];
    igdbByOtherName = [EARTHBOUND, EARTHBOUND_BEGINNINGS];
    const copies = [{ format, edition: null, seasons: [], completeSeries: false }];
    const row = { line: 1, title, mediaType: "GAME" as const, year: null, copies, isUnsure: false };

    expect(matchTitle(row, await search(title))).toMatchObject({ isCertain: true, result: { externalId } });
  });

  it("uses the title in Latin letters when the Japanese one has none", async () => {
    igdbByOtherName = [
      igdbGame(5, "Mega Man X", "1993-12-17", ["Super Famicom"], {
        game_localizations: [{ name: "ロックマンX", region: 3 }],
        alternative_names: [{ name: "Rockman X", comment: "Japanese title - romanization" }],
      }),
    ];

    expect((await search("ロックマンX"))[0]).toMatchObject({ title: "Rockman X", coverUrl: null });
    expect((await search("rockman x"))[0]).toMatchObject({ title: "Rockman X" });
  });

  it("has no cover rather than the Western box when the Japanese one is missing", async () => {
    const megaMan = igdbGame(5, "Mega Man X", "1993-12-17", ["Super Famicom"], {
      game_localizations: [{ name: "Rockman X", region: 3 }],
      alternative_names: [{ name: "Rockman X", comment: "Japanese title" }],
    });
    igdbByName = [megaMan];
    igdbByOtherName = [megaMan];

    expect((await search("rockman x"))[0]).toMatchObject({ title: "Rockman X", coverUrl: null });
  });

  it("doesn't list a game twice when its Japanese title is the same", async () => {
    igdbByOtherName = [igdbGame(6, "Mother 3", "2006-04-20", ["Game Boy Advance"], { game_localizations: [{ name: "MOTHER3", region: 3 }] })];
    rawgResults = [];

    expect(await search("mother 3")).toHaveLength(1);
  });

  it("still searches main titles when the other titles can't be searched", async () => {
    otherNamesStatus = 504;
    igdbByName = [HOLIDAY_GOLF];

    expect((await search("holiday golf")).map(({ title }) => title)).toContain("Outlaw Golf: Holiday Golf");
  });
});

describe("searching for a game RAWG lacks", () => {
  it("finds it in IGDB, ahead of RAWG's similar titles", async () => {
    rawgResults = [rawgGame(1, "Outlaw Golf", "2002-06-10", ["Xbox"]), rawgGame(2, "Outlaw Golf 2", "2004-10-21", ["Xbox"])];
    igdbByName = [igdbGame(3438, "Outlaw Golf", "2002-06-10", ["Xbox"]), HOLIDAY_GOLF];

    const results = await search("outlaw golf holiday golf");

    expect(results.map(({ source, externalId }) => `${source} ${externalId}`)).toEqual(["IGDB 78687", "RAWG 1", "RAWG 2"]);
    expect(results[0]).toMatchObject({ releaseDate: "2002-12-12", availablePlatforms: ["Xbox"], coverUrl: coverOf("co78687") });
  });

  it("leaves out add-ons, phone games and unrelated finds", async () => {
    igdbByName = [
      igdbGame(1, "Millionaire: WWE DLC Pack", "2021-01-01", ["PC (Microsoft Windows)"], { game_type: 1 }),
      igdbGame(2, "Millionaire", "2010-01-01", ["iOS", "Android"]),
      igdbGame(3, "Billionaire", "2010-01-01", ["Xbox"]),
    ];

    expect(await search("millionaire")).toEqual([]);
  });

  it.each([
    ["is down", () => { igdbStatus = 503; }],
    ["has no keys", () => vi.stubEnv("IGDB_CLIENT_ID", "")],
  ])("uses RAWG alone when IGDB %s", async (_case, arrange) => {
    rawgResults = [rawgGame(1, "Outlaw Golf", "2002-06-10", ["Xbox"])];
    arrange();

    expect(await search("outlaw golf")).toMatchObject([{ externalId: "1", coverUrl: PROMO_ART }]);
  });
});

describe("searching for a game with many versions", () => {
  const TITLE = "Who Wants to Be a Millionaire: 2nd Edition";
  beforeEach(() => {
    rawgResults = [rawgGame(1, TITLE, "2000-06-20", ["PC", "PlayStation"])];
    igdbByName = [
      igdbGame(265057, TITLE, "2001-12-31", ["Game Boy Color"]),
      igdbGame(22015, TITLE, "2000-06-20", ["PlayStation", "PlayStation 2", "PC (Microsoft Windows)"]),
    ];
  });

  it("lists each with its own box, oldest first, and a game in both catalogs once", async () => {
    expect(await search("who wants to be a millionaire 2nd edition")).toMatchObject([
      { source: "RAWG", externalId: "1", coverUrl: coverOf("co22015") },
      { source: "IGDB", externalId: "265057", coverUrl: coverOf("co265057"), availablePlatforms: ["GBC"] },
    ]);
  });

  it("finds the version a shop's longer name means", async () => {
    rawgResults = [rawgGame(1, "Who Wants To Be A Millionaire: 1st Edition", "2007-11-02", ["Wii"])];
    igdbByName = [
      igdbGame(2, "Who Wants to Be a Millionaire", "2020-10-29", ["PlayStation 5"]),
      igdbGame(178767, "Who Wants to Be a Millionaire: New Edition", "2021-12-07", ["PlayStation 5", "Xbox One"]),
    ];

    const results = await search("Who Wants to be a Millionaire?: New Edition Maximum Games", "PS5");

    expect(results.map(({ externalId }) => externalId)).toEqual(["178767", "2", "1"]);
  });

  it("puts the scanned platform first", async () => {
    expect((await search(TITLE, "GBC"))[0]).toMatchObject({ externalId: "265057" });
  });

  it("keeps games of different years apart when several share the title", async () => {
    rawgResults = [rawgGame(1, "Wheel of Fortune", "2010-11-02", ["Wii"])];
    igdbByName = [
      igdbGame(2, "Wheel of Fortune", "1998-01-01", ["PlayStation", "Wii"]),
      igdbGame(3, "Wheel of Fortune", "2017-11-07", ["PlayStation 4", "Wii"]),
    ];

    const results = await search("wheel of fortune");

    expect(results.map(({ externalId, coverUrl }) => [externalId, coverUrl])).toEqual([
      ["2", coverOf("co2")],
      ["1", PROMO_ART],
      ["3", coverOf("co3")],
    ]);
  });

  it("recognizes a game the catalogs title a little differently", async () => {
    rawgResults = [rawgGame(1, "Super Smash Bros. Wii U", "2014-11-21", ["Wii U"])];
    igdbByName = [igdbGame(2, "Super Smash Bros. for Wii U", "2014-11-21", ["Wii U"])];

    expect(await search("super smash bros")).toMatchObject([{ externalId: "1", coverUrl: coverOf("co2") }]);
  });
});

describe("searching for a game's ports", () => {
  // Platforms and dates as each catalog lists them.
  it.each([
    {
      title: "Command & Conquer",
      platform: "N64",
      year: 1995,
      rawg: [rawgGame(52815, "Command & Conquer", "1995-08-31", ["PC", "PlayStation", "Classic Macintosh", "SEGA Saturn"])],
      igdb: [igdbGame(647, "Command & Conquer", "1995-08-31", ["Nintendo 64", "PC (Microsoft Windows)", "PlayStation"])],
      expected: { externalId: "52815", availablePlatforms: ["PC", "PS1", "Classic Macintosh", "Saturn", "N64"] },
    },
    {
      title: "Deal or No Deal",
      platform: "Wii",
      year: 2006,
      rawg: [
        rawgGame(2, "Deal or No Deal", "2021-02-19", ["PC", "macOS"]),
        rawgGame(37677, "Deal or No Deal (2006)", "2006-11-01", ["Game Boy Advance", "PC"]),
      ],
      igdb: [
        igdbGame(4800, "Deal or No Deal", "2006-10-30", ["Wii", "PC (Microsoft Windows)"]),
        igdbGame(248609, "Deal or No Deal", "2007-07-01", ["Game Boy Advance", "Nintendo DS"]),
      ],
      expected: { externalId: "37677", availablePlatforms: ["GBA", "PC", "Wii"] },
    },
    {
      title: "Wild Guns Reloaded",
      platform: "Switch",
      year: null,
      rawg: [rawgGame(617, "Wild Guns Reloaded", "2016-12-20", ["PC", "PlayStation 4"])],
      igdb: [igdbGame(25675, "Wild Guns Reloaded", "2016-12-13", ["PlayStation 4", "PC (Microsoft Windows)", "Nintendo Switch"])],
      expected: { externalId: "617", availablePlatforms: ["PC", "PS4", "Switch"] },
    },
  ])("finds $title for the $platform, which only IGDB lists", async ({ title, platform, year, rawg, igdb, expected }) => {
    rawgResults = rawg;
    igdbByName = igdb;
    const copies = [{ format: platform, edition: null, seasons: [], completeSeries: false }];
    const row = { line: 1, title, mediaType: "GAME" as const, year, copies, isUnsure: false };

    const results = await search(title);

    expect(results.filter(({ externalId }) => externalId === expected.externalId)).toMatchObject([expected]);
    expect(matchTitle(row, results)).toMatchObject({ isCertain: true, result: { externalId: expected.externalId } });
  });

  it("doesn't add the platforms of another game with the same title", async () => {
    rawgResults = [rawgGame(1, "Wheel of Fortune", "2010-11-02", ["Wii"])];
    igdbByName = [
      igdbGame(2, "Wheel of Fortune", "1998-01-01", ["PlayStation", "Wii"]),
      igdbGame(3, "Wheel of Fortune", "2017-11-07", ["PlayStation 4", "Wii"]),
    ];

    const results = await search("wheel of fortune");

    expect(results.find(({ externalId }) => externalId === "1")).toMatchObject({ availablePlatforms: ["Wii"] });
  });
});

describe("the details of a game from IGDB", () => {
  beforeEach(() => {
    igdbByName = [EARTHBOUND];
  });

  it("are the Japanese release's own, without what names the Western one", async () => {
    expect(await lookUp("2899:japan")).toMatchObject({
      title: "Mother 2",
      coverUrl: coverOf("cocae4"),
      overview: "Ness leaves home to fight Giygas.",
      creator: "Ape",
      esrbRating: null,
    });
    expect(queries[0]).toContain("where id = 2899;");
  });

  it("have no cover rather than the Western box when the Japanese one is missing", async () => {
    igdbByName = [{ ...EARTHBOUND, game_localizations: [{ name: "Mother 2", region: 3 }] } as typeof EARTHBOUND];

    expect(await lookUp("2899:japan")).toMatchObject({ title: "Mother 2", coverUrl: null });
  });

  it("are the Western release's for its own id", async () => {
    expect(await lookUp("2899")).toMatchObject({ title: "EarthBound", coverUrl: coverOf("co2899"), esrbRating: "T" });
  });

  it.each(["2899; limit 500", "2899:usa", "abc"])("aren't asked for with an id like %s", async (id) => {
    expect(await lookUp(id)).toBeNull();
    expect(queries).toEqual([]);
  });

  it("aren't found for a game IGDB removed", async () => {
    igdbByName = [];

    expect(await lookUp("2899")).toBeNull();
  });
});

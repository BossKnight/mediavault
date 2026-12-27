import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lookupMediaDetails, searchMedia } from "@/lib/external-apis";
import type { VerseDbIssue, VerseDbSeries } from "@/lib/external-apis/types";
import { lookupVerseDbCode, VerseDbLimitError } from "@/lib/external-apis/versedb";
import { comicTitle, keyCategory, parseComicQuery } from "@/lib/external-apis/versedb-normalize";

const fetchMock = vi.fn<typeof fetch>();
const searchedFor = () =>
  fetchMock.mock.calls.map(([url]) => new URL(String(url)).searchParams.get("q"));

function issue(id: number, issue_number: string, series: VerseDbSeries): VerseDbIssue {
  return { id, issue_number, series };
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("VERSEDB_API_KEY", "versedb-key");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("parseComicQuery", () => {
  it.each([
    ["saga 1", { series: "saga", issueNumber: "1", wantsCollection: false }],
    ["Saga #1", { series: "Saga", issueNumber: "1", wantsCollection: false }],
    ["Saga#1", { series: "Saga", issueNumber: "1", wantsCollection: false }],
    ["Saga vol 1", { series: "Saga", issueNumber: "1", wantsCollection: true }],
    ["Saga, Volume 1", { series: "Saga", issueNumber: "1", wantsCollection: true }],
    ["Amazing Spider-Man 700.1", { series: "Amazing Spider-Man", issueNumber: "700.1", wantsCollection: false }],
    ["Watchmen", null],
    ["300", null],
    ["Area51", null],
  ])("reads %j", (query, expected) => {
    expect(parseComicQuery(query)).toEqual(expected);
  });
});

describe("comicTitle", () => {
  const series = (name: string, publication_type: string | null, cached_issues_count = 10) => ({
    name,
    publication_type,
    cached_issues_count,
  });

  it.each([
    [series("Saga", "regular_series"), "1", "Chapter One", "Saga #1"],
    [series("Saga", "collected_edition"), "1", "Volume One", "Saga Vol. 1"],
    [series("Batman", "collected_edition"), "5", "Vol. 5: The Dying City", "Batman Vol. 5: The Dying City"],
    [series("Scott Pilgrim", "graphic_novel_series"), "2", "Vs. The World", "Scott Pilgrim Vol. 2: Vs. The World"],
    [series("The Killing Joke", "one_shot", 1), "1", "The Killing Joke", "The Killing Joke"],
    [series("Absolute Watchmen", "collected_edition", 1), "1", "Watchmen", "Absolute Watchmen"],
    [series("New Series", "regular_series", 1), "1", null, "New Series #1"],
    [series("Giant-Size", null), null, null, "Giant-Size"],
  ])("names %j number %j", (seriesInfo, issueNumber, name, expected) => {
    expect(comicTitle(seriesInfo, issueNumber, name)).toBe(expected);
  });
});

describe("keyCategory", () => {
  it.each([
    ["First full appearance of Venom", "FIRST_APPEARANCE"],
    ["First team appearance of Foot Clan", "FIRST_APPEARANCE"],
    ["First appearance of Death", "FIRST_APPEARANCE"],
    ["First cameo appearance of Wolverine", "CAMEO"],
    ["Death of Gwen Stacy", "DEATH"],
    ["Origin of Spider-Man", "ORIGIN"],
    ["Iconic cover by John Romita Sr.", "ICONIC_COVER"],
    ["Classic battle of Hulk vs. Wolverine", "OTHER"],
  ])("files %j under %s", (description, category) => {
    expect(keyCategory(description)).toBe(category);
  });
});

describe("searching comics", () => {
  it("puts the original series' issue above foreign editions and collections", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        data: [
          issue(1, "1", { name: "Spawn", publication_type: null }),
          issue(2, "1", { name: "Spawn", publication_type: "collected_edition" }),
          issue(3, "1", { name: "Spawn", publication_type: "regular_series" }),
          issue(4, "10", { name: "Spawn", publication_type: "regular_series" }),
        ],
      }),
    );

    const results = await searchMedia("the spawn 1", "COMIC");

    expect(searchedFor()).toEqual(["the spawn #1"]);
    expect(results.map(({ externalId }) => externalId)).toEqual(["3", "2", "1"]);
  });

  it("puts the collection first when a volume is asked for", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        data: [
          issue(1, "1", { name: "Saga", publication_type: "regular_series" }),
          issue(2, "1", { name: "Saga", publication_type: "collected_edition" }),
        ],
      }),
    );

    const results = await searchMedia("saga vol 1", "COMIC");

    expect(searchedFor()).toEqual(["saga #1"]);
    expect(results.map(({ title }) => title)).toEqual(["Saga Vol. 1", "Saga #1"]);
  });

  it("lists a series' issues in number order", async () => {
    const watchmen = { name: "Watchmen", start_year: 1986 };
    fetchMock.mockResolvedValue(
      Response.json({ data: [issue(1, "10", watchmen), issue(2, "2", watchmen), issue(3, "1", { name: "Before" })] }),
    );

    const results = await searchMedia("watchmen", "COMIC");

    expect(results.map(({ title }) => title)).toEqual(["Watchmen #2", "Watchmen #10", "Before #1"]);
  });

  it("puts series named like the search above ones that only share a story title", async () => {
    const lastRonin = { name: "TMNT: The Last Ronin", start_year: 2020, publication_type: "limited_series" };
    fetchMock.mockResolvedValue(
      Response.json({
        data: [
          { ...issue(1, "9", { name: "Old Man Logan" }), name: "The Last Ronin Part 1" },
          issue(2, "1", { name: "TMNT: The Last Ronin Design Archive", publication_type: "one_shot" }),
          issue(3, "2", lastRonin),
          issue(4, "1", lastRonin),
          issue(5, "1", {
            name: "TMNT: The Last Ronin",
            start_year: 2022,
            publication_type: "collected_edition",
            cached_issues_count: 1,
          }),
        ],
      }),
    );

    const results = await searchMedia("the last ronin", "COMIC");

    expect(results.map(({ title, isGraphicNovel }) => [title, isGraphicNovel])).toEqual([
      ["TMNT: The Last Ronin #1", false],
      ["TMNT: The Last Ronin #2", false],
      ["TMNT: The Last Ronin", true],
      ["TMNT: The Last Ronin Design Archive", false],
      ["Old Man Logan #9", false],
    ]);
  });

  it("keeps VerseDB's order when no series is named like the search", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ data: [issue(1, "1", { name: "Wolverine" }), issue(2, "1", { name: "Batman" })] }),
    );

    const results = await searchMedia("the golden temple", "COMIC");

    expect(results.map(({ externalId }) => externalId)).toEqual(["1", "2"]);
  });

  it("searches again when the number belongs to the title", async () => {
    const series = { name: "Spider-Man 2099", publication_type: "regular_series" };
    fetchMock
      .mockResolvedValueOnce(Response.json({ data: [issue(1, "209", { name: "Spider-Man" })] }))
      .mockResolvedValueOnce(Response.json({ data: [issue(2, "1", series)] }));

    const results = await searchMedia("Spider-Man 2099", "COMIC");

    expect(searchedFor()).toEqual(["Spider-Man #2099", "Spider-Man 2099"]);
    expect(results.map(({ title }) => title)).toEqual(["Spider-Man 2099 #1"]);
  });

  it("leaves out adults-only issues", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ data: [{ ...issue(1, "1", { name: "Adults only" }), is_nsfw: true }] }),
    );

    expect(await searchMedia("adults", "COMIC")).toEqual([]);
  });

  it("fails when the key is missing or its limit is used up", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 429 }));
    await expect(searchMedia("saga", "COMIC")).rejects.toBeInstanceOf(VerseDbLimitError);

    vi.stubEnv("VERSEDB_API_KEY", "");
    await expect(searchMedia("saga", "COMIC")).rejects.toThrow("VERSEDB_API_KEY");
  });
});

describe("a comic's details", () => {
  const lookup = () => lookupMediaDetails({ source: "VERSEDB", externalId: "87828", mediaType: "COMIC" });

  it("reads the series, creators and key facts", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        data: {
          id: 87828,
          issue_number: "300",
          release_date: "1988-01-12",
          series: {
            name: "The Amazing Spider-Man",
            start_year: 1963,
            publication_type: "regular_series",
            genres: [
              { id: 12, name: "War" },
              { id: 4, name: "Fantasy" },
              { id: 1, name: "Superhero" },
              { id: 2, name: "Horror" },
            ],
          },
          publisher: { name: "Marvel Comics" },
          creators: [
            { name: "Todd McFarlane", role: "Inker" },
            { name: "Todd McFarlane", role: "Penciller" },
            { name: "David Michelinie", role: "Writer" },
            { name: "Jim Salicrup", role: "Editor" },
          ],
          characters: [{ name: "Venom" }],
          key_issue_reasons: [
            { name: "First appearance of A Bystander", category: "appearance" },
            { name: "First full appearance of Venom", category: "appearance" },
          ],
        },
      }),
    );

    expect(await lookup()).toMatchObject({
      title: "The Amazing Spider-Man #300",
      releaseDate: "1988-01-12",
      creator: "David Michelinie",
      genres: ["Superhero", "Horror", "Fantasy"],
      comic: { seriesStartYear: 1963, issueNumber: "300", publisher: "Marvel Comics" },
      creators: [
        { name: "David Michelinie", role: "Writer" },
        { name: "Todd McFarlane", role: "Penciller, Inker" },
      ],
      keyReasons: [
        { category: "FIRST_APPEARANCE", description: "First full appearance of Venom" },
        { category: "FIRST_APPEARANCE", description: "First appearance of A Bystander" },
      ],
    });
  });

  describe("how it was published", () => {
    const issue = {
      id: 87828,
      issue_number: "8",
      cover_date: "2017-08-01",
      page_count: 32,
      min_age: 12,
      series: { name: "Avengers", language: "en" },
      publisher: { id: 1, name: "Marvel Comics" },
    };
    const serve = (publisher: () => Response) =>
      fetchMock.mockImplementation(async (url) =>
        String(url).includes("/publishers/1") ? publisher() : Response.json({ data: issue }),
      );

    it("reads the cover date, pages, language, age and publisher's logo", async () => {
      const logo = "https://media.versedb.com/marvel.webp";
      serve(() => Response.json({ data: { logo_url: logo } }));

      expect((await lookup())?.publication).toEqual({
        coverDate: "2017-08-01",
        pageCount: 32,
        language: "en",
        minAge: 12,
        characters: [],
        storyTitle: null,
        imprint: null,
        publisherLogoUrl: logo,
      });
    });

    it.each([
      ["can't be loaded", () => new Response(null, { status: 500 })],
      ["is on a host the app doesn't load pictures from", () => Response.json({ data: { logo_url: "https://example.com/a.png" } })],
    ])("goes without a logo that %s", async (_reason, answer) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      serve(answer);

      expect((await lookup())?.publication).toMatchObject({ pageCount: 32, publisherLogoUrl: null });
    });
  });

  describe("its variant covers", () => {
    const issueResponse = () => Response.json({ data: { ...issue(87828, "300", { name: "Saga" }) } });

    it("lists the named ones, without adults-only covers or pictures from elsewhere", async () => {
      fetchMock.mockImplementation(async (url) =>
        String(url).includes("/variants")
          ? Response.json({
              data: [
                { variant_name: " Cover B ", cover_url: "https://media.versedb.com/b-cover_lg.webp" },
                { variant_name: "Cover C", cover_url: "https://example.com/c.webp" },
                { variant_name: "Cover D", is_nsfw: true },
                { variant_name: null },
              ],
            })
          : issueResponse(),
      );

      expect((await lookup())?.variants).toEqual([
        { name: "Cover B", coverUrl: "https://media.versedb.com/b-cover_lg.webp" },
        { name: "Cover C", coverUrl: null },
      ]);
    });

    it("still gives the details when the list can't be loaded", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      fetchMock.mockImplementation(async (url) =>
        String(url).includes("/variants") ? new Response(null, { status: 500 }) : issueResponse(),
      );

      expect(await lookup()).toMatchObject({ title: "Saga #300", variants: [] });
    });
  });

  it("is null for an issue VerseDB doesn't have", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 404 }));

    expect(await lookup()).toBeNull();
  });
});

describe("scanning a comic", () => {
  const variants = [
    { variant_id: null, variant_name: "Cover A", cover_url: "https://media.versedb.com/a-cover_md.webp" },
    { variant_id: 7, variant_name: "Cover B", cover_url: "https://media.versedb.com/b-cover_md.webp" },
  ];
  const scan = (suggested_variant_id: number | null) => {
    fetchMock.mockImplementation(async () =>
      Response.json({ data: issue(1, "8", { name: "Avengers" }), variants, suggested_variant_id }),
    );
    return lookupVerseDbCode("upc", "75960608603000841");
  };

  it("names the variant cover the barcode is on, with the larger picture", async () => {
    const [comic] = await scan(7);

    expect(comic?.variant).toEqual({ name: "Cover B", coverUrl: "https://media.versedb.com/b-cover_lg.webp" });
  });

  it("names no variant for the standard cover", async () => {
    const [comic] = await scan(null);

    expect(comic?.title).toBe("Avengers #8");
    expect(comic).not.toHaveProperty("variant");
  });
});

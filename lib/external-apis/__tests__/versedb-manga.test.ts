import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchByIsbn, searchMangaByCode } from "@/lib/barcode-lookup";
import { lookupMediaDetails, searchMedia } from "@/lib/external-apis";
import { VerseDbLimitError } from "@/lib/external-apis/versedb";

const fetchMock = vi.fn<typeof fetch>();
const calls = () => fetchMock.mock.calls.map(([url]) => new URL(String(url)));

/** Answers each request with the first route whose text its address contains, or a 404. */
function serve(routes: Record<string, unknown>) {
  fetchMock.mockImplementation(async (url) => {
    const route = Object.keys(routes).find((part) => decodeURIComponent(String(url)).includes(part));
    return route ? Response.json(routes[route]) : new Response(null, { status: 404 });
  });
}

const series = (id: number, name: string, fields = {}) => ({
  id,
  name,
  start_year: 2003,
  publisher_name: "VIZ Media",
  cached_issues_count: 72,
  ...fields,
});

const titles = (results: { title: string }[]) => results.map(({ title }) => title);

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("VERSEDB_API_KEY", "versedb-key");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("searching manga", () => {
  it("finds English series, the exact title first", async () => {
    serve({ "medium=manga": { data: [series(1, "Mao-chan"), series(2, "Mao")] } });

    const results = await searchMedia("mao", "MANGA");

    expect(results[0]).toMatchObject({
      source: "VERSEDB",
      externalId: "2",
      mediaType: "MANGA",
      title: "Mao",
      releaseDate: "2003-01-01",
      volumeCount: 72,
      comic: { publisher: "VIZ Media", issueNumber: null },
    });
    expect(calls()).toHaveLength(1);
    expect(calls()[0]!.searchParams.get("languages")).toBe("en");
  });

  it("looks for Korean and Chinese series when no manga has the title", async () => {
    serve({
      "medium=manga&": { data: [series(1, "My Solo Exchange Diary")] },
      "medium=manhwa": { data: [series(2, "Solo Leveling")] },
      "medium=manhua": { data: [] },
    });

    expect(titles(await searchMedia("solo leveling", "MANGA"))).toEqual(["Solo Leveling", "My Solo Exchange Diary"]);
  });

  it("shows an adult series only for its exact title, labeled", async () => {
    serve({ "medium=manga": { data: [series(1, "Example", { is_nsfw: true }), series(2, "Example Days")] } });

    const [adult] = await searchMedia("example", "MANGA");
    expect(adult).toMatchObject({ title: "Example", isAdult: true });
    expect(titles(await searchMedia("exam", "MANGA"))).toEqual(["Example Days"]);
  });
});

describe("a manga's details", () => {
  it("lists the released volumes, with the plot and creators of the first", async () => {
    serve({
      "/series/7/issues": {
        data: [
          { id: 70, issue_number: "0" },
          { id: 71, issue_number: "1" },
          { id: 72, issue_number: "1.5" },
          { id: 73, issue_number: "2", is_unreleased: true },
        ],
      },
      "/series/7": { data: series(7, "Jujutsu Kaisen", { publisher: { name: "VIZ Media" } }) },
      "/issues/70": {
        data: {
          id: 70,
          issue_number: "0",
          solicitation: "Curses.",
          creators: [
            { name: "Gege Akutami", role: "Writer" },
            { name: "John Bae", role: "Editor" },
          ],
        },
      },
    });

    const result = await lookupMediaDetails({ source: "VERSEDB", externalId: "7", mediaType: "MANGA" });

    expect(result).toMatchObject({
      volumes: [0, 1],
      overview: "Curses.",
      creator: "Gege Akutami",
      creators: [{ name: "Gege Akutami", role: "Writer" }],
    });
  });

  it("describes the whole series and dates its first and latest released volumes", async () => {
    const volume = (id: number, release_date: string, fields = {}) => ({ id, issue_number: String(id), release_date, ...fields });
    const logo = "https://media.versedb.com/viz.webp";
    serve({
      "/series/7/issues": {
        data: [volume(1, "2020-04-14"), volume(2, "2020-09-01"), volume(3, "2030-01-08", { is_unreleased: true })],
      },
      "/series/7": {
        data: series(7, "Naruto", {
          publisher: { id: 5, name: "VIZ Media" },
          publisher_description: "A whole series.",
          status: "Completed",
          language: "en",
          min_age: 13,
        }),
      },
      "/issues/1": { data: volume(1, "2020-04-14", { solicitation: "Only volume 1." }) },
      "/publishers/5": { data: { logo_url: logo } },
    });

    const result = await lookupMediaDetails({ source: "VERSEDB", externalId: "7", mediaType: "MANGA" });

    expect(result).toMatchObject({
      overview: "A whole series.",
      publication: {
        seriesStatus: "Completed",
        language: "en",
        minAge: 13,
        volumeCount: 2,
        firstVolumeDate: "2020-04-14",
        latestVolumeDate: "2020-09-01",
        publisherLogoUrl: logo,
      },
    });
  });

  it("is null for a series VerseDB doesn't have", async () => {
    serve({});
    expect(await lookupMediaDetails({ source: "VERSEDB", externalId: "7", mediaType: "MANGA" })).toBeNull();
  });
});

describe("a manga's barcode", () => {
  const naruto = { id: 7, name: "Naruto", start_year: 2003 };

  it("names the series and the volume", async () => {
    serve({ "/lookup/isbn/9781421502410": { data: { id: 1, issue_number: "11", series: naruto } } });

    expect(await searchByIsbn("9781421502410", "MANGA")).toEqual([
      expect.objectContaining({ externalId: "7", mediaType: "MANGA", title: "Naruto", volumeNumber: 11 }),
    ]);
  });

  it("goes by the book's own title when VerseDB doesn't have the ISBN", async () => {
    serve({
      "openlibrary.org/api/books": {
        "ISBN:9780316473088": { title: "Delicious in Dungeon, Vol. 2", key: "/books/OL1M" },
      },
      "medium=manga": { data: [series(5, "Delicious in Dungeon"), series(6, "Delicious")] },
    });

    const results = await searchByIsbn("9780316473088", "MANGA");

    expect(results).toEqual([expect.objectContaining({ externalId: "5", volumeNumber: 2 })]);
  });

  it("finds nothing for a book that isn't a numbered volume", async () => {
    serve({ "openlibrary.org/api/books": { "ISBN:9780261103573": { title: "The Hobbit", key: "/books/OL2M" } } });
    expect(await searchByIsbn("9780261103573", "MANGA")).toEqual([]);
  });

  it("offers every series sharing an older barcode", async () => {
    const match = (series_id: number) => ({ issue_id: series_id, series_id, series_name: "Akira", issue_number: "1" });
    fetchMock.mockResolvedValue(Response.json({ matches: [match(1), match(2)] }, { status: 409 }));

    expect(await searchMangaByCode("012345678905")).toHaveLength(2);
  });

  it("reports VerseDB's limit instead of guessing", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 429 }));
    await expect(searchByIsbn("9781421502410", "MANGA")).rejects.toThrow(VerseDbLimitError);
  });
});

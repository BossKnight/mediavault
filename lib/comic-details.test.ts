import { describe, expect, it } from "vitest";
import { correctComicDetails } from "@/lib/comic-details";
import type { CatalogCopy } from "@/types/media";

type Row = Parameters<typeof correctComicDetails>[0];

const comic = {
  seriesName: "The Walking Dead",
  seriesStartYear: 2006,
  issueNumber: "1",
  publisher: "Image Comics",
  coverDate: new Date("2006-07-01"),
  pageCount: null,
  language: "en",
  minAge: null,
  publisherLogoUrl: null,
  seriesStatus: null,
  volumeCount: null,
  firstVolumeDate: null,
  latestVolumeDate: null,
  characters: ["Rick Grimes"],
  storyTitle: null,
  imprint: "",
};

function makeRow(corrections: Partial<Row> = {}, item: Partial<Row["mediaItem"]> = {}): Row {
  return {
    genresOverride: [],
    authorsOverride: [],
    subjectsOverride: [],
    bookKindOverride: null,
    releaseDateOverride: null,
    publisherOverride: null,
    overviewOverride: null,
    charactersOverride: [],
    creatorsOverride: {},
    storyTitleOverride: null,
    imprintOverride: null,
    issueNumberOverride: null,
    coverDateOverride: null,
    ...corrections,
    mediaItem: {
      mediaType: "COMIC",
      title: "The Walking Dead Vol. 1: Book One",
      creator: "Robert Kirkman",
      genres: ["Horror"],
      overview: "Zombies.",
      releaseDate: new Date("2006-07-19"),
      comic,
      ...item,
    },
  };
}

const copy = (fields: Partial<CatalogCopy>): CatalogCopy => ({
  id: "c1",
  format: null,
  edition: null,
  seasons: [],
  completeSeries: false,
  ...fields,
});

describe("correctComicDetails", () => {
  it("shows the provider's details, with the story taken from the title", () => {
    const { details, automaticDetails } = correctComicDetails(makeRow(), []);

    expect(details).toMatchObject({ title: "The Walking Dead Vol. 1: Book One", creator: "Robert Kirkman" });
    expect(details.comic).toMatchObject({ storyTitle: "Book One", coverDate: "2006-07-01T00:00:00.000Z" });
    expect(automaticDetails).toEqual({});
  });

  it("puts corrections in place and keeps the provider's values beside them", () => {
    const row = makeRow({
      issueNumberOverride: "2",
      storyTitleOverride: "Book Two",
      charactersOverride: ["Michonne"],
      publisherOverride: "Skybound",
      creatorsOverride: { Writer: ["Kirkman", "Moore"] },
      genresOverride: ["Drama"],
    });

    const { details, automaticDetails } = correctComicDetails(row, []);

    expect(details).toMatchObject({ title: "The Walking Dead Vol. 2: Book Two", creator: "Kirkman, Moore", genres: ["Drama"] });
    expect(details.comic).toMatchObject({ issueNumber: "2", characters: ["Michonne"], publisher: "Skybound" });
    expect(automaticDetails).toMatchObject({
      title: "The Walking Dead Vol. 1: Book One",
      shortGenres: ["Horror"],
      comic: { issueNumber: "1", characters: ["Rick Grimes"], publisher: "Image Comics" },
    });
  });

  it("renumbers a single issue without adding its story to the title", () => {
    const item = { title: "The Walking Dead #1" };

    const { details } = correctComicDetails(makeRow({ issueNumberOverride: "3", storyTitleOverride: "Days Gone Bye" }, item), []);

    expect(details.title).toBe("The Walking Dead #3");
    expect(details.comic?.storyTitle).toBe("Days Gone Bye");
  });

  it("uses the first copy's pages and language", () => {
    const { details } = correctComicDetails(makeRow(), [copy({ pageCount: 304, language: "fr" }), copy({ pageCount: 1 })]);

    expect(details.comic).toMatchObject({ pageCount: 304, language: "fr" });
  });

  it("moves a release date that only stands in for the cover date", () => {
    const corrected = { coverDateOverride: new Date("2006-08-01") };
    const standIn = makeRow(corrected, { releaseDate: comic.coverDate });

    expect(correctComicDetails(standIn, []).details.releaseDate).toBe("2006-08-01T00:00:00.000Z");
    expect(correctComicDetails(makeRow(corrected), []).details.releaseDate).toBe("2006-07-19T00:00:00.000Z");
  });

  it("takes corrections to a title without details of its own", () => {
    const { details, automaticDetails } = correctComicDetails(
      makeRow({ issueNumberOverride: "4" }, { title: "Haunted Mask", comic: null }),
      [],
    );

    expect(details).toMatchObject({ title: "Haunted Mask", comic: { seriesName: "Haunted Mask", issueNumber: "4" } });
    expect(automaticDetails).toEqual({ comic: null });
  });
});

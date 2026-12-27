import { describe, expect, it } from "vitest";
import { toCatalogEntry } from "@/lib/catalog";
import { getDisplayCoverUrl } from "@/types/media";

describe("toCatalogEntry", () => {
  type Row = Parameters<typeof toCatalogEntry>[0];
  const row = (fields: Partial<Row>, mediaType = "TV"): Row =>
    ({
      id: "entry-1",
      userId: "user-1",
      mediaItemId: "media-1",
      ownership: "OWNED",
      rating: null,
      reviewNotes: null,
      ownedSeasons: [],
      completeSeries: false,
      platforms: [],
      platform: null,
      createdAt: new Date("2026-01-01"),
      updatedAt: new Date("2026-01-01"),
      titleOverride: null,
      coverUrlOverride: null,
      copies: [],
      images: [],
      genresOverride: [],
      authorsOverride: [],
      subjectsOverride: [],
      studiosOverride: [],
      countriesOverride: [],
      illustrators: [],
      charactersOverride: [],
      creatorsOverride: {},
      storyTitleOverride: null,
      imprintOverride: null,
      issueNumberOverride: null,
      coverDateOverride: null,
      seriesGroup: null,
      mediaItem: { id: "media-1", source: "TMDB", externalId: "60573", mediaType, title: "Silicon Valley", releaseDate: null, coverUrl: null, overview: null, genres: [], creator: null, authors: [], subtitle: null, isbn: null, createdAt: new Date(), updatedAt: new Date() },
      ...fields,
    }) as Row;

  it("reads stored copies and works out the platforms and seasons from them", () => {
    const entry = toCatalogEntry(
      row({
        platforms: ["VHS"], // stale older value, ignored once copies exist
        copies: [
          { id: "c1", progressId: "entry-1", format: "Blu-Ray", edition: null, seasons: [4], completeSeries: false, volumes: [], barcode: "043396530218", publisher: null, pageCount: null, publicationDate: null, country: null, language: null, translators: [], variantName: null, variantCoverUrl: null, variantLetter: null, completeness: null, hasBox: false, hasManual: false, region: null, createdAt: new Date() },
          { id: "c2", progressId: "entry-1", format: "DVD", edition: "Box set", seasons: [5], completeSeries: false, volumes: [], barcode: null, publisher: null, pageCount: null, publicationDate: null, country: null, language: null, translators: [], variantName: null, variantCoverUrl: null, variantLetter: null, completeness: null, hasBox: false, hasManual: false, region: null, createdAt: new Date() },
        ],
      }),
    );
    expect(entry.copies).toEqual([
      { id: "c1", format: "Blu-Ray", edition: null, seasons: [4], completeSeries: false, barcode: "043396530218" },
      { id: "c2", format: "DVD", edition: "Box set", seasons: [5], completeSeries: false, barcode: null },
    ]);
    expect(entry).toMatchObject({ platforms: ["Blu-Ray", "DVD"], ownedSeasons: [4, 5], completeSeries: false, seasonsNeedReview: false });
  });

  it("reads an entry saved before copies existed from its older fields", () => {
    const entry = toCatalogEntry(row({ platforms: ["Blu-Ray", "DVD"], ownedSeasons: [4, 5] }));
    expect(entry.copies).toEqual([
      { id: null, format: "Blu-Ray", edition: null, seasons: [4, 5], completeSeries: false },
      { id: null, format: "DVD", edition: null, seasons: [], completeSeries: false },
    ]);
    expect(entry).toMatchObject({ platforms: ["Blu-Ray", "DVD"], ownedSeasons: [4, 5], seasonsNeedReview: true });
  });

  it("writes out the volumes of a manga across its copies, and nothing for other types", () => {
    const copies = [[1, 2, 3], [3, 6]].map((volumes, index) => ({
      id: `c${index}`, progressId: "entry-1", format: null, edition: null, seasons: [], completeSeries: false, volumes, barcode: null, publisher: null, pageCount: null, publicationDate: null, country: null, language: null, translators: [], variantName: null, variantCoverUrl: null, variantLetter: null, completeness: null, hasBox: false, hasManual: false, region: null, createdAt: new Date(),
    }));

    const manga = toCatalogEntry(row({ copies }, "MANGA"));
    const comic = toCatalogEntry(row({ copies }, "COMIC"));

    expect(manga.volumeRuns).toBe("1–3, 6");
    expect(comic).not.toHaveProperty("volumeRuns");
  });

  it("shows a comic with the variant cover of its first copy, unless the user chose another cover", () => {
    const variantCoverUrl = "https://media.versedb.com/variant.webp";
    const copies = [
      { id: "c1", progressId: "entry-1", format: null, edition: null, seasons: [], completeSeries: false, volumes: [], barcode: null, publisher: null, pageCount: null, publicationDate: null, country: null, language: null, translators: [], variantName: "Cover B", variantCoverUrl, variantLetter: null, completeness: null, hasBox: false, hasManual: false, region: null, createdAt: new Date() },
    ];

    const comic = toCatalogEntry(row({ copies }, "COMIC"));
    const withOwnCover = toCatalogEntry(row({ copies, coverUrlOverride: "https://example.com/mine.jpg" }, "COMIC"));

    expect(comic.copies[0]).toMatchObject({ variantName: "Cover B", variantCoverUrl });
    expect(getDisplayCoverUrl(comic)).toBe(variantCoverUrl);
    expect(getDisplayCoverUrl(withOwnCover)).toBe("https://example.com/mine.jpg");
  });

  it("numbers a Goosebumps book unless the user moved it out of the series", () => {
    const book = row({ seriesOverride: null }, "BOOK");
    book.mediaItem = { ...book.mediaItem, title: "Go Eat Worms!", creator: "Robert Lawrence Stine" };

    expect(toCatalogEntry(book).seriesNumber).toBe("Goosebumps #21");
    expect(toCatalogEntry({ ...book, seriesOverride: "" })).not.toHaveProperty("seriesNumber");
    expect(toCatalogEntry({ ...book, seriesOverride: "Slappy" })).not.toHaveProperty("seriesNumber");
  });

  it("leaves the series out of a book's title only when its number is shown", () => {
    const title = "The Barking Ghost: Goosebumps #32";
    const book = row({ seriesOverride: null }, "BOOK");
    book.mediaItem = { ...book.mediaItem, title, creator: "Robert Lawrence Stine" };

    expect(toCatalogEntry(book).mediaItem.title).toBe("The Barking Ghost");
    expect(toCatalogEntry(book).mediaItem.providerTitle).toBe(title);
    expect(toCatalogEntry({ ...book, seriesOverride: "" }).mediaItem.title).toBe(title);
  });
});

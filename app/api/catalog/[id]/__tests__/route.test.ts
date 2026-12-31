import { beforeEach, describe, expect, it, vi } from "vitest";
import { entryRow, fakeUpdate } from "@/app/api/catalog/__tests__/fake-entry";

const { findUnique, findBoxes, update, getCurrentUserId } = vi.hoisted(() => ({
  findUnique: vi.fn(),
  findBoxes: vi.fn(),
  update: vi.fn(),
  getCurrentUserId: vi.fn(),
}));
vi.mock("@/lib/prisma", () => {
  const client = { userMediaProgress: { findUnique, update }, gameBox: { findMany: findBoxes }, $queryRaw: vi.fn() };
  return { prisma: { ...client, $transaction: (run: (tx: typeof client) => unknown) => run(client) } };
});
vi.mock("@/lib/session", () => ({ getCurrentUserId }));

import { PUT } from "@/app/api/catalog/[id]/route";

const put = (body: unknown) =>
  PUT(new Request("http://localhost/api/catalog/entry-1", { method: "PUT", body: JSON.stringify(body) }), {
    params: Promise.resolve({ id: "entry-1" }),
  });

const dogma = entryRow({
  mediaType: "MOVIE",
  copies: [
    { format: "Blu-Ray", edition: "Collector's Edition" },
    { format: "4K UHD", edition: "Anniversary Edition" },
  ],
});

beforeEach(() => {
  getCurrentUserId.mockReset().mockResolvedValue("user-1");
  findUnique.mockReset().mockResolvedValue(dogma);
  update.mockReset().mockImplementation(fakeUpdate(() => findUnique.mock.results[0]!.value));
});

describe("PUT /api/catalog/[id]", () => {
  it("shows the box chosen for a platform", async () => {
    findBoxes.mockResolvedValue([{ id: "box-1", platform: "PS2" }]);

    const response = await put({ chosenBoxIds: ["box-1"] });

    expect(response.status).toBe(200);
    expect(update.mock.calls[0]![0].data.boxes.updateMany).toEqual([
      { where: { platform: { in: ["PS2"] } }, data: { isChosen: false } },
      { where: { id: { in: ["box-1"] } }, data: { isChosen: true } },
    ]);
  });

  it("refuses a box that isn't the entry's", async () => {
    findBoxes.mockResolvedValue([]);

    expect((await put({ chosenBoxIds: ["box-9"] })).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it("replaces every copy when given copies", async () => {
    const response = await put({ copies: [{ format: "DVD", edition: "Criterion Collection" }] });
    const { entry } = await response.json();

    expect(update.mock.calls[0]![0].data).toMatchObject({
      copies: { deleteMany: {}, create: [{ format: "DVD", edition: "Criterion Collection", seasons: [], completeSeries: false }] },
      platforms: [],
      platform: null,
    });
    expect(entry.platforms).toEqual(["DVD"]);
  });

  it("converts an older entry when its copies are saved", async () => {
    findUnique.mockResolvedValue(entryRow({ mediaType: "TV", platforms: ["DVD"], ownedSeasons: [1] }));

    await put({ copies: [{ format: "DVD", seasons: [2, 1] }] });

    expect(update.mock.calls[0]![0].data).toMatchObject({
      copies: { create: [{ format: "DVD", edition: null, seasons: [1, 2], completeSeries: false }] },
      platforms: [],
      ownedSeasons: [],
    });
  });

  it("keeps an older entry's guessed seasons marked for review when other fields change", async () => {
    findUnique.mockResolvedValue(
      entryRow({ mediaType: "TV", platforms: ["DVD", "Blu-Ray"], ownedSeasons: [4, 5] }),
    );

    const { entry } = await (await put({ rating: 5 })).json();

    expect(entry).toMatchObject({ rating: 5, seasonsNeedReview: true });
  });

  it("leaves copies alone when the edit doesn't touch them", async () => {
    await put({ rating: 4 });

    expect(update.mock.calls[0]![0].data).toEqual({ rating: 4 });
  });

  it("ignores a status sent by a page loaded before it was removed", async () => {
    const response = await put({ status: "COMPLETED", rating: 4 });

    expect(response.status).toBe(200);
    expect(update.mock.calls[0]![0].data).toEqual({ rating: 4 });
  });

  it("saves the user's own series and place", async () => {
    await put({ seriesOverride: " Alien ", seriesPosition: 2 });

    expect(update.mock.calls[0]![0].data).toMatchObject({ seriesOverride: "Alien", seriesPosition: 2 });
  });

  it.each(["MOVIE", "TV", "BOOK", "COMIC", "MANGA"])("saves the user's own plot for a %s", async (mediaType) => {
    findUnique.mockResolvedValue(entryRow({ mediaType }));

    const { entry } = await (await put({ overviewOverride: "  A cat goes home. " })).json();

    expect(update.mock.calls[0]![0].data).toEqual({ overviewOverride: "A cat goes home." });
    expect(entry.mediaItem.overview).toBe("A cat goes home.");
  });

  it("saves corrections to a comic, leaving out jobs without names", async () => {
    findUnique.mockResolvedValue(entryRow({ mediaType: "COMIC" }));

    const response = await put({
      storyTitleOverride: " Venom ",
      issueNumberOverride: "",
      coverDateOverride: "May 1988",
      releaseDateOverride: "1938-04-18",
      charactersOverride: ["Venom"],
      creatorsOverride: { Writer: ["David Michelinie"], Inker: [] },
      seriesGroup: " Spider-Man ",
      copies: [{ variantLetter: " B ", pageCount: 48, language: "en", publisher: "Marvel" }],
    });

    expect(update.mock.calls[0]![0].data).toMatchObject({
      storyTitleOverride: "Venom",
      issueNumberOverride: null,
      coverDateOverride: new Date("1988-05-01"),
      releaseDateOverride: new Date("1938-04-18"),
      charactersOverride: ["Venom"],
      creatorsOverride: { Writer: ["David Michelinie"] },
      seriesGroup: "Spider-Man",
    });
    const { entry } = await response.json();
    expect(entry.copies).toMatchObject([{ variantLetter: "B", pageCount: 48, language: "en" }]);
    expect(entry.copies[0]).not.toHaveProperty("publisher");
  });

  it.each([
    [{ coverDateOverride: "Smarch 1988" }, "Enter the cover date like Jul 2006, or just the year."],
    [{ creatorsOverride: { Editor: ["Jim Salicrup"] } }, expect.any(String)],
    // The digits every issue of the series shares.
    [{ copies: [{ barcode: "759606086030" }] }, "Enter the comic's ISBN, or its whole barcode with the small digits beside it."],
  ])("rejects %j for a comic", async (changes, error) => {
    findUnique.mockResolvedValue(entryRow({ mediaType: "COMIC" }));

    const response = await put(changes);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
    expect(update).not.toHaveBeenCalled();
  });

  it("goes back to the automatic plot when the user's is cleared, and rejects one that's too long", async () => {
    await put({ overviewOverride: "" });
    const tooLong = await put({ overviewOverride: "x".repeat(10_001) });

    expect(update.mock.calls[0]![0].data).toEqual({ overviewOverride: null });
    expect(tooLong.status).toBe(400);
  });

  it.each(["FICTION", "NONFICTION", null])("saves %j as a book's kind", async (bookKindOverride) => {
    await put({ bookKindOverride });

    expect(update.mock.calls[0]![0].data).toEqual({ bookKindOverride });
  });

  it.each(["https://example.com/a.jpg", "/api/images/photo-1", null])("accepts the cover %j", async (coverUrlOverride) => {
    expect((await put({ coverUrlOverride })).status).toBe(200);
  });

  it.each(["http://example.com/a.jpg", "javascript:alert(1)", "a.jpg"])("refuses the cover %j", async (coverUrlOverride) => {
    const response = await put({ coverUrlOverride });

    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain("https://");
    expect(update).not.toHaveBeenCalled();
  });

  it("rejects an unknown book kind", async () => {
    const response = await put({ bookKindOverride: "POETRY" });

    expect(response.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    [" Cloverfield 2 ", "Cloverfield 2"],
    ["  ", null],
    [null, null],
  ])("saves the sort title %j as %j", async (sortTitle, saved) => {
    await put({ sortTitle });

    expect(update.mock.calls[0]![0].data).toMatchObject({ sortTitle: saved });
  });

  it("rejects a sort title that is too long", async () => {
    const response = await put({ sortTitle: "x".repeat(1000) });

    expect(response.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it.each([0, 1.5, "2"])("rejects %j as a place in a series", async (seriesPosition) => {
    const response = await put({ seriesPosition });

    expect(response.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it("saves a title override without touching the copies", async () => {
    const response = await put({ titleOverride: "Dogma (Remastered)" });
    const { entry } = await response.json();

    expect(entry.titleOverride).toBe("Dogma (Remastered)");
    expect(entry.copies).toHaveLength(2);
  });

  it("finds only the user's own entries", async () => {
    findUnique.mockResolvedValue(entryRow({ userId: "someone-else" }));
    expect((await put({ rating: 4 })).status).toBe(404);
  });

  describe("a book's printing details", () => {
    const book = entryRow({ mediaType: "BOOK", copies: [{ format: "Paperback" }] });
    beforeEach(() => findUnique.mockResolvedValue(book));

    it("stores them with the date in one form, and cleans the ISBN", async () => {
      const copies = [
        { publisher: " Bantam ", pageCount: 835, publicationDate: "August 4, 1997", barcode: "978-0-553-57340-4" },
      ];

      await put({ copies });

      expect(update.mock.calls[0]![0].data.copies.create).toMatchObject([
        { publisher: "Bantam", pageCount: 835, publicationDate: "1997-08-04", barcode: "9780553573404" },
      ]);
    });

    it.each([
      [{ barcode: "9780553573405" }, "That ISBN isn't valid. Check the number and try again."],
      [{ publicationDate: "next week" }, "Enter the publication date like Mar 5, 2009, or just the year."],
      [{ pageCount: 0 }, "Enter at least 1 page."],
    ])("refuses %o", async (copy, error) => {
      const response = await put({ copies: [copy] });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error });
      expect(update).not.toHaveBeenCalled();
    });
  });
});

describe("PUT /api/catalog/[id] for a book", () => {
  const corrections = {
    subtitleOverride: " A Romance ",
    authorsOverride: [" John Fowles ", "Someone Else"],
    illustrators: ["An Illustrator"],
    genresOverride: ["Romance"],
    subjectsOverride: ["Lyme Regis"],
    overviewOverride: "A gentleman meets an outcast.",
  };

  beforeEach(() => findUnique.mockResolvedValue(entryRow({ mediaType: "BOOK" })));

  it("saves corrected details and shows them in place of the provider's", async () => {
    const { entry } = await (await put(corrections)).json();

    expect(entry).toMatchObject({ illustrators: ["An Illustrator"], shortGenres: ["Romance"] });
    expect(entry.mediaItem).toMatchObject({
      subtitle: "A Romance",
      authors: ["John Fowles", "Someone Else"],
      author: { name: "John Fowles", filedAs: "Fowles, John" },
      genres: ["Lyme Regis"],
      overview: "A gentleman meets an outcast.",
    });
    expect(entry.automaticDetails).toEqual({ subtitle: null, authors: [], shortGenres: [], genres: [], overview: null });
  });

  it("follows the provider again when the corrections are cleared", async () => {
    await put({ subtitleOverride: null, authorsOverride: [], subjectsOverride: [], genresOverride: [] });

    expect(update.mock.calls[0]![0].data).toMatchObject({ subtitleOverride: null, authorsOverride: [] });
  });

  it("saves a copy's country, language and translators", async () => {
    const origin = { country: "Canada", language: "en", translators: ["Matthew Ward"] };

    const { entry } = await (await put({ copies: [origin] })).json();

    expect(entry.copies).toMatchObject([origin]);
  });

  it.each([
    { authorsOverride: [""] },
    { authorsOverride: Array(21).fill("Name") },
    { illustrators: ["x".repeat(121)] },
    { subtitleOverride: "x".repeat(201) },
    { subjectsOverride: "Fiction" },
    { copies: [{ country: "Narnia" }] },
    { copies: [{ language: "eng" }] },
    { copies: [{ translators: [""] }] },
  ])("rejects %j", async (body) => {
    expect((await put(body)).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it("ignores them for other types", async () => {
    findUnique.mockResolvedValue(entryRow({ mediaType: "COMIC" }));

    await put(corrections);

    const { data } = update.mock.calls[0]![0];
    expect(data).toMatchObject({ overviewOverride: corrections.overviewOverride });
    expect(data).not.toHaveProperty("authorsOverride");
    expect(data).not.toHaveProperty("subtitleOverride");
  });
});

describe("PUT /api/catalog/[id] for a game", () => {
  const corrections = {
    releaseDateOverride: "1990-11-21",
    developerOverride: " Nintendo EAD ",
    publisherOverride: "Nintendo",
    ageRatingOverride: "E",
    genresOverride: ["Platformer"],
    overviewOverride: "Mario meets Yoshi.",
  };

  beforeEach(() => findUnique.mockResolvedValue(entryRow({ mediaType: "GAME", copies: [{ format: "SNES", barcode: "123" }] })));

  it("saves corrected details and shows them in place of the provider's", async () => {
    const { entry } = await (await put(corrections)).json();

    expect(update.mock.calls[0]![0].data).toMatchObject({
      releaseDateOverride: new Date("1990-11-21"),
      developerOverride: "Nintendo EAD",
    });
    expect(entry.mediaItem).toMatchObject({
      releaseDate: "1990-11-21T00:00:00.000Z",
      creator: "Nintendo EAD",
      publisher: "Nintendo",
      genres: ["Platformer"],
      overview: "Mario meets Yoshi.",
    });
    expect(entry.mediaItem.esrbRating).toBe("E");
    expect(entry.automaticDetails).toEqual({ releaseDate: null, creator: null, publisher: null, esrbRating: null, genres: [], overview: null });
  });

  it.each([
    { releaseDateOverride: "1990" },
    { releaseDateOverride: "0002-01-01" },
    { ageRatingOverride: "Everyone" },
    { ageRatingOverride: "PEGI 12" },
    { genresOverride: [""] },
    { developerOverride: "x".repeat(121) },
    { copies: [{ region: "Mars" }] },
    { copies: [{ completeness: "GRADED" }] },
    { copies: [{ barcode: "850024479341" }] },
  ])("rejects %j", async (body) => {
    expect((await put(body)).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it("saves a copy's barcode, region and completeness, leaving an odd barcode stored before alone", async () => {
    const details = { completeness: "CIB", hasBox: true, hasManual: true, region: "Japan" };

    const { entry } = await (
      await put({ copies: [{ format: "SNES", barcode: "123" }, { format: "SNES", barcode: "8500 2447 9340", ...details }] })
    ).json();

    expect(entry.copies).toMatchObject([{ barcode: "123" }, { barcode: "850024479340", ...details }]);
  });

  it("ignores a developer and age rating for comics", async () => {
    findUnique.mockResolvedValue(entryRow({ mediaType: "COMIC" }));

    await put({ rating: 4, ...corrections });

    const { data } = update.mock.calls[0]![0];
    expect(data).toMatchObject({ rating: 4, overviewOverride: "Mario meets Yoshi." });
    expect(data).not.toHaveProperty("developerOverride");
    expect(data).not.toHaveProperty("ageRatingOverride");
  });

  it("refuses someone who isn't signed in", async () => {
    getCurrentUserId.mockResolvedValue(null);

    expect((await put(corrections)).status).toBe(401);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("PUT /api/catalog/[id] for a movie or TV show", () => {
  const corrections = {
    releaseDateOverride: "1927-01-10",
    runtimeOverride: 153,
    ageRatingOverride: " Not rated ",
    studiosOverride: [" UFA "],
    countriesOverride: ["Germany"],
    languageOverride: "de",
    originalTitleOverride: "Metropolis (1927)",
    taglineOverride: "A mediator is needed.",
    genresOverride: ["Science Fiction"],
  };
  const typed = { englishTitle: " Metropolis ", outline: "A city divided. " };

  it("saves corrected details and shows them in place of the provider's", async () => {
    const { entry } = await (await put({ ...corrections, ...typed })).json();

    expect(entry).toMatchObject({ englishTitle: "Metropolis", outline: "A city divided." });
    expect(entry.mediaItem).toMatchObject({ releaseDate: "1927-01-10T00:00:00.000Z", genres: ["Science Fiction"] });
    expect(entry.mediaItem.screen).toMatchObject({
      runtimeMinutes: 153,
      certification: "Not rated",
      studios: ["UFA"],
      countries: ["Germany"],
      language: "de",
      originalTitle: "Metropolis (1927)",
      tagline: "A mediator is needed.",
    });
  });

  it("takes a series status for a show and not for a movie", async () => {
    await put({ showStatusOverride: "Ended" });
    findUnique.mockResolvedValue(entryRow({ mediaType: "TV" }));
    const { entry } = await (await put({ showStatusOverride: "Ended" })).json();

    expect(update.mock.calls[0]![0].data).toEqual({});
    expect(entry.mediaItem.screen.showStatus).toBe("Ended");
  });

  it.each([
    { releaseDateOverride: "1066-10-14" },
    { runtimeOverride: 0 },
    { runtimeOverride: 10_000 },
    { languageOverride: "Klingon" },
    { studiosOverride: [""] },
    { taglineOverride: "x".repeat(301) },
    { outline: "x".repeat(1_001) },
    { showStatusOverride: "Watching" },
    { copies: [{ barcode: "850024479341" }] },
  ])("rejects %j", async (body) => {
    findUnique.mockResolvedValue(entryRow({ mediaType: "TV" }));

    expect((await put(body)).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it("refuses someone who isn't signed in", async () => {
    getCurrentUserId.mockResolvedValue(null);

    expect((await put(corrections)).status).toBe(401);
    expect(update).not.toHaveBeenCalled();
  });
});

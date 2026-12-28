import type { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import { fetchCatalogPage } from "@/lib/catalog-query";
import { CATALOG_PAGE_SIZE } from "@/lib/page-size";
import { prisma } from "@/lib/prisma";
import { fetchCatalogStats } from "@/lib/section-stats";
import type { CatalogSort, MediaType } from "@/types/media";

let userId: string;
let otherUserId: string;

async function createUser(email: string) {
  const user = await prisma.user.create({ data: { email, passwordHash: "unused" }, select: { id: true } });
  return user.id;
}

async function addEntry(
  ownerId: string,
  title: string,
  entry: Omit<Prisma.UserMediaProgressCreateInput, "user" | "mediaItem"> = {},
  mediaType: MediaType = "MOVIE",
) {
  await prisma.userMediaProgress.create({
    data: {
      ...entry,
      user: { connect: { id: ownerId } },
      mediaItem: { create: { source: "TMDB", externalId: `${ownerId}-${title}`, mediaType, title } },
    },
  });
}

function titles(page: Awaited<ReturnType<typeof fetchCatalogPage>>) {
  return page.entries.map((entry) => entry.mediaItem.title);
}

beforeEach(async () => {
  userId = await createUser("collector@example.com");
  otherUserId = await createUser("other@example.com");
});

describe("fetchCatalogPage", () => {
  it("lists series of one group together, one series after another", async () => {
    const addIssue = async (seriesName: string, issueNumber: number, year: number, entry = {}) => {
      const title = `${seriesName} #${issueNumber}`;
      await addEntry(userId, title, entry, "COMIC");
      await prisma.mediaItem.updateMany({
        where: { title },
        data: { releaseDate: new Date(`${year}-01-02`) },
      });
      const { id } = await prisma.mediaItem.findFirstOrThrow({ where: { title } });
      await prisma.comicDetail.create({
        data: { mediaItemId: id, seriesName, issueNumber: String(issueNumber), issueOrder: issueNumber },
      });
    };
    const inGroup = { seriesGroup: "Ninja Turtles" };
    await addIssue("TMNT Adventures", 2, 1989, inGroup);
    await addIssue("TMNT", 1, 1984, { seriesGroup: "ninja turtles" });
    await addIssue("TMNT Adventures", 1, 1989, { ...inGroup, issueNumberOverride: "3" });
    await addIssue("TMNT", 2, 1985, inGroup);
    await addIssue("Saga", 1, 2012);

    const page = await fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "COMIC", sort: "series" });
    const { filters } = await fetchCatalogStats(userId, "OWNED");

    expect(titles(page)).toEqual(["TMNT #1", "TMNT #2", "TMNT Adventures #2", "TMNT Adventures #3", "Saga #1"]);
    expect(new Set(page.entries.slice(0, 4).map(({ seriesLabel }) => seriesLabel?.toLowerCase())).size).toBe(1);
    const series = filters.COMIC?.find(({ key }) => key === "series")?.options.map(({ label, count }) => [label.toLowerCase(), count]);
    expect(series).toEqual([["ninja turtles", 4], ["saga", 1]]);
  });

  it("lists grouped manga under the group, among the rest", async () => {
    await addEntry(userId, "Akira", {}, "MANGA");
    await addEntry(userId, "Boruto", { seriesGroup: "Naruto books" }, "MANGA");
    await addEntry(userId, "Naruto", { seriesGroup: "Naruto books" }, "MANGA");
    await addEntry(userId, "One Piece", {}, "MANGA");

    const page = await fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "MANGA", sort: "series" });

    expect(titles(page)).toEqual(["Akira", "Boruto", "Naruto", "One Piece"]);
    expect(page.entries.map(({ seriesLabel }) => seriesLabel)).toEqual(["Akira", "Naruto books", "Naruto books", "One Piece"]);
  });

  it("returns an empty page for a user with no entries", async () => {
    await addEntry(otherUserId, "Dune");

    const page = await fetchCatalogPage(userId, { ownership: "OWNED" });

    expect(page).toEqual({ entries: [], nextCursor: null });
  });

  it("keeps wishlist entries out of the vault", async () => {
    await addEntry(userId, "Owned");
    await addEntry(userId, "Wanted", { ownership: "WISHLIST" });

    const page = await fetchCatalogPage(userId, { ownership: "OWNED" });

    expect(titles(page)).toEqual(["Owned"]);
  });

  it("finds a renamed title by either name, ignoring case", async () => {
    await addEntry(userId, "Provider Name", { titleOverride: "My Name" });
    await addEntry(userId, "Unrelated");

    const byProviderName = await fetchCatalogPage(userId, { ownership: "OWNED", q: "provider" });
    const byOwnName = await fetchCatalogPage(userId, { ownership: "OWNED", q: "MY NAME" });

    expect(byProviderName.entries).toHaveLength(1);
    expect(byOwnName.entries).toHaveLength(1);
  });

  it("ignores accents and punctuation in a search, and keeps the filters in use", async () => {
    await addEntry(userId, "Pokémon Red", { copies: { create: { format: "Game Boy" } } }, "GAME");
    await addEntry(userId, "Pokémon Pearl", { copies: { create: { format: "DS" } } }, "GAME");
    await addEntry(userId, "Tetris", { copies: { create: { format: "DS" } } }, "GAME");
    await addEntry(otherUserId, "Pokémon Blue", {}, "GAME");
    const search = { ownership: "OWNED", mediaType: "GAME", q: "pokemon" } as const;

    const all = await fetchCatalogPage(userId, { ...search, sort: "title" });
    const onDs = await fetchCatalogPage(userId, { ...search, choices: { format: "DS" } });

    expect(titles(all)).toEqual(["Pokémon Pearl", "Pokémon Red"]);
    expect(titles(onDs)).toEqual(["Pokémon Pearl"]);
  });

  it("finds a movie by its original and English titles", async () => {
    await addEntry(userId, "Spirited Away", { englishTitle: "The Spiriting Away" });
    await addEntry(userId, "Unrelated");
    await prisma.mediaItem.updateMany({ where: { title: "Spirited Away" }, data: { originalTitle: "Sen to Chihiro" } });
    const find = async (q: string) => titles(await fetchCatalogPage(userId, { ownership: "OWNED", q }));

    expect(await find("chihiro")).toEqual(["Spirited Away"]);
    expect(await find("spiriting")).toEqual(["Spirited Away"]);
  });

  it("keeps a movie's corrections through a refresh, and says what they replaced", async () => {
    await addEntry(userId, "Alien", { runtimeOverride: 117, studiosOverride: ["Brandywine"], ageRatingOverride: "R" });
    await prisma.mediaItem.updateMany({ data: { runtimeMinutes: 116, studios: ["Fox"], certification: "X", tagline: "In space" } });

    const { entries } = await fetchCatalogPage(userId, { ownership: "OWNED" });

    expect(entries[0]!.mediaItem.screen).toMatchObject({ runtimeMinutes: 117, studios: ["Brandywine"], certification: "R", tagline: "In space" });
    expect(entries[0]!.automaticScreen).toEqual({ runtimeMinutes: 116, studios: ["Fox"], certification: "X" });
  });

  it("finds a platform in copies and in older entries, whatever their spelling", async () => {
    await addEntry(userId, "New", { copies: { create: { format: "PS2" } } }, "GAME");
    await addEntry(userId, "Old", { platforms: ["PlayStation 2"] }, "GAME");
    await addEntry(userId, "Elsewhere", { copies: { create: { format: "PC" } } }, "GAME");

    const page = await fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "GAME", choices: { format: "PS2" }, sort: "title" });
    const stats = await fetchCatalogStats(userId, "OWNED");

    expect(titles(page)).toEqual(["New", "Old"]);
    expect(stats.filters.GAME).toEqual([
      {
        key: "format",
        total: 3,
        options: [
          { value: "PC", label: "PC", count: 1 },
          { value: "PS2", label: "PlayStation 2", count: 2 },
        ],
      },
    ]);
  });

  it("files a game by its corrected date and genres, which a refresh keeps", async () => {
    const corrections = { releaseDateOverride: new Date("1990-11-21"), genresOverride: ["Platformer"] };
    await addEntry(userId, "Super Mario World", corrections, "GAME");
    await prisma.mediaItem.updateMany({ data: { releaseDate: new Date("2006-01-01"), genres: ["Puzzle"] } });
    const show = (choices: Record<string, string>) =>
      fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "GAME", choices, sort: "title" });

    const corrected = await show({ genre: "Platformer", date: "1990" });
    const automatic = await show({ genre: "Puzzle" });

    expect(corrected.entries[0]).toMatchObject({
      mediaItem: { releaseDate: "1990-11-21T00:00:00.000Z", genres: ["Platformer"] },
      automaticDetails: { releaseDate: "2006-01-01T00:00:00.000Z", genres: ["Puzzle"] },
    });
    expect(automatic.entries).toEqual([]);
  });

  it("sorts, files and finds a book by its corrected authors and genres", async () => {
    await addEntry(userId, "The Magus", { authorsOverride: ["John Fowles", "Zadie Coauthor"], genresOverride: ["Romance"] }, "BOOK");
    await addEntry(userId, "Emma", {}, "BOOK");
    await prisma.mediaItem.updateMany({ where: { title: "The Magus" }, data: { creator: "Aaron Wrong" } });
    await prisma.mediaItem.updateMany({ where: { title: "Emma" }, data: { creator: "Jane Austen", authors: ["Jane Austen", "A Helper"] } });
    const show = (params: object) => fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "BOOK", sort: "author", ...params });

    expect(titles(await show({}))).toEqual(["Emma", "The Magus"]);
    expect(titles(await show({ choices: { author: "John Fowles" } }))).toEqual(["The Magus"]);
    expect(titles(await show({ choices: { genre: "Romance" } }))).toEqual(["The Magus"]);
    expect(titles(await show({ q: "zadie" }))).toEqual(["The Magus"]);
    expect(titles(await show({ q: "helper" }))).toEqual(["Emma"]);
    expect(titles(await show({ q: "wrong" }))).toEqual([]);
  });

  it("filters books by kind, with the user's own choice winning", async () => {
    await addEntry(userId, "Dracula", {}, "BOOK");
    await addEntry(userId, "Mislabeled", { bookKindOverride: "NONFICTION" }, "BOOK");
    await prisma.mediaItem.updateMany({ data: { genres: ["Fiction"] } });
    await addEntry(userId, "CompTIA A+ Study Guide", {}, "BOOK");
    await addEntry(userId, "Unknown", {}, "BOOK");

    const showBooks = async (format: string) =>
      titles(await fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "BOOK", choices: { format }, sort: "title" }));
    const stats = await fetchCatalogStats(userId, "OWNED");

    expect(await showBooks("Fiction")).toEqual(["Dracula"]);
    expect(await showBooks("Non-fiction")).toEqual(["CompTIA A+ Study Guide", "Mislabeled"]);
    expect(await showBooks("Not set")).toEqual(["Unknown"]);
    expect(stats.filters.BOOK?.find(({ key }) => key === "format")?.options).toEqual([
      { value: "Fiction", label: "Fiction", count: 1 },
      { value: "Non-fiction", label: "Non-fiction", count: 2 },
      { value: "Not set", label: "Not set", count: 1 },
    ]);
  });

  it("sorts unrated entries after rated ones", async () => {
    await addEntry(userId, "Unrated");
    await addEntry(userId, "Low", { rating: 1 });
    await addEntry(userId, "High", { rating: 5 });

    const page = await fetchCatalogPage(userId, { ownership: "OWNED", sort: "rating" });

    expect(titles(page)).toEqual(["High", "Low", "Unrated"]);
  });

  it("sorts by IMDb rating, with unrated titles last", async () => {
    await addEntry(userId, "Unrated");
    await addEntry(userId, "Low");
    await addEntry(userId, "High");
    await prisma.mediaItem.updateMany({ where: { title: "Low" }, data: { imdbRating: 5.1 } });
    await prisma.mediaItem.updateMany({ where: { title: "High" }, data: { imdbRating: 9 } });

    const page = await fetchCatalogPage(userId, { ownership: "OWNED", sort: "imdb" });

    expect(titles(page)).toEqual(["High", "Low", "Unrated"]);
  });

  it("sorts comics by series, run and issue number", async () => {
    const addComic = async (seriesName: string, seriesStartYear: number, issueNumber: string) => {
      const title = `${seriesName} #${issueNumber} (${seriesStartYear})`;
      await addEntry(userId, title, {}, "COMIC");
      const { id } = await prisma.mediaItem.findFirstOrThrow({ where: { title }, select: { id: true } });
      const issueOrder = Number(issueNumber);
      await prisma.comicDetail.create({
        data: { mediaItemId: id, seriesName, seriesStartYear, issueNumber, issueOrder },
      });
    };
    await addComic("Spider-Man", 2018, "1");
    await addComic("Spider-Man", 1963, "10");
    await addComic("Spider-Man", 1963, "2");
    await addComic("Saga", 2012, "3");

    const page = await fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "COMIC", sort: "title" });

    expect(titles(page)).toEqual([
      "Saga #3 (2012)",
      "Spider-Man #2 (1963)",
      "Spider-Man #10 (1963)",
      "Spider-Man #1 (2018)",
    ]);
  });

  it("groups, filters and heads comics by series, with the user's own series winning", async () => {
    const addComic = async (title: string, series: { seriesName: string; seriesStartYear?: number }, seriesOverride?: string) => {
      await addEntry(userId, title, { seriesOverride }, "COMIC");
      const { id } = await prisma.mediaItem.findFirstOrThrow({ where: { title }, select: { id: true } });
      await prisma.comicDetail.create({ data: { mediaItemId: id, ...series } });
    };
    const monsterBlood = "Monster Blood (Goosebumps Graphic Novel #2)";
    const basement = "Stay Out of the Basement (Goosebumps Graphic Novel #3)";
    await addComic(basement, { seriesName: basement });
    await addComic(monsterBlood, { seriesName: monsterBlood });
    await addComic("Batman One", { seriesName: "Batman", seriesStartYear: 1940 });
    await addComic("Batman Two", { seriesName: "Batman", seriesStartYear: 2016 });
    await addComic("Annual", { seriesName: "Annual" }, "Batman (2016)");
    await addComic("Alone", { seriesName: "Alone" }, "");
    const query = { ownership: "OWNED", mediaType: "COMIC", sort: "series" } as const;

    const all = await fetchCatalogPage(userId, query);
    const goosebumps = await fetchCatalogPage(userId, { ...query, choices: { series: "Goosebumps Graphic Novels" } });
    const { filters } = await fetchCatalogStats(userId, "OWNED");

    expect(all.entries.map(({ seriesLabel, mediaItem }) => [seriesLabel, mediaItem.title])).toEqual([
      ["Batman (1940)", "Batman One"],
      ["Batman (2016)", "Annual"],
      ["Batman (2016)", "Batman Two"],
      ["Goosebumps Graphic Novels", monsterBlood],
      ["Goosebumps Graphic Novels", basement],
      [undefined, "Alone"],
    ]);
    expect(titles(goosebumps)).toEqual([monsterBlood, basement]);
    expect(filters.COMIC?.[0]?.options.map(({ label, count }) => [label, count])).toEqual([
      ["Batman (1940)", 1],
      ["Batman (2016)", 2],
      ["Goosebumps Graphic Novels", 2],
      ["No series", 1],
    ]);
  });

  it("counts a manga's volumes, and lists authors by last name", async () => {
    await addEntry(userId, "Naruto", { copies: { create: [{ volumes: [1, 2] }, { volumes: [2, 3] }] } }, "MANGA");
    for (const title of ["It", "Horns", "Beowulf"]) await addEntry(userId, title, {}, "BOOK");
    await prisma.mediaItem.updateMany({ where: { title: "It" }, data: { creator: "Stephen King" } });
    await prisma.mediaItem.updateMany({ where: { title: "Horns" }, data: { creator: "Joe Hill" } });

    const { filters } = await fetchCatalogStats(userId, "OWNED");
    const byKing = await fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "BOOK", choices: { author: "Stephen King" } });
    const combined = await fetchCatalogPage(userId, {
      ownership: "OWNED",
      mediaType: "BOOK",
      choices: { author: "Stephen King", format: "Non-fiction" },
    });

    expect(filters.MANGA).toEqual([
      { key: "series", total: 3, countsVolumes: true, options: [{ value: "Naruto", label: "Naruto", count: 3 }] },
    ]);
    expect(filters.BOOK?.[0]?.options.map(({ label }) => label)).toEqual(["Joe Hill", "Stephen King", "Unknown author"]);
    expect(titles(byKing)).toEqual(["It"]);
    expect(titles(combined)).toEqual([]);
  });

  it("narrows by genre and release date together, counting what each leaves", async () => {
    await addEntry(userId, "Alien", {});
    await addEntry(userId, "The Thing", {});
    await addEntry(userId, "Undated", {});
    const describeItem = (title: string, year: number | null, genres: string[]) =>
      prisma.mediaItem.updateMany({
        where: { title },
        data: { genres, releaseDate: year === null ? null : new Date(`${year}-01-01`) },
      });
    await describeItem("Alien", 1979, ["Horror", "Science Fiction"]);
    await describeItem("The Thing", 1982, ["Horror"]);
    await describeItem("Undated", null, []);
    const query = { ownership: "OWNED", mediaType: "MOVIE", sort: "title" } as const;

    const eighties = await fetchCatalogPage(userId, { ...query, choices: { genre: "Horror", date: "1980s" } });
    const byYear = await fetchCatalogPage(userId, { ...query, choices: { date: "1979" } });
    const undated = await fetchCatalogPage(userId, { ...query, choices: { date: "No date", genre: "No genre" } });
    const everything = await fetchCatalogPage(userId, query);

    expect(titles(eighties)).toEqual(["The Thing"]);
    expect(eighties.filters?.find(({ key }) => key === "date")?.options.map(({ value }) => value)).toEqual(["1980s", "1970s"]);
    expect(titles(byYear)).toEqual(["Alien"]);
    expect(titles(undated)).toEqual(["Undated"]);
    expect(everything.filters).toBeUndefined();
  });

  it("filters the wishlist by the format wanted, apart from the vault", async () => {
    await addEntry(userId, "Wanted", { ownership: "WISHLIST", wantedFormat: "PS2" }, "GAME");
    await addEntry(userId, "Any", { ownership: "WISHLIST" }, "GAME");
    await addEntry(userId, "Owned", { copies: { create: { format: "PS2" } } }, "GAME");

    const page = await fetchCatalogPage(userId, { ownership: "WISHLIST", mediaType: "GAME", choices: { format: "PS2" } });
    const { filters } = await fetchCatalogStats(userId, "WISHLIST");

    expect(titles(page)).toEqual(["Wanted"]);
    expect(filters.GAME?.[0]?.options).toEqual([
      { value: "PS2", label: "PlayStation 2", count: 1 },
      { value: "Not set", label: "Not set", count: 1 },
    ]);
  });

  it("sorts titles without a leading The, using the name the user gave them", async () => {
    await addEntry(userId, "The Thing");
    await addEntry(userId, "Aladdin");
    await addEntry(userId, "The Amityville Horror");
    await addEntry(userId, "Zodiac", { titleOverride: "The Blob" });
    await addEntry(otherUserId, "Alien");

    const page = await fetchCatalogPage(userId, { ownership: "OWNED", sort: "title" });

    expect(titles(page)).toEqual(["Aladdin", "The Amityville Horror", "Zodiac", "The Thing"]);
  });

  it("sorts manga by the user's own title, and returns the volumes owned", async () => {
    const addManga = async (title: string, entry = {}) => {
      await addEntry(userId, title, entry, "MANGA");
      const { id } = await prisma.mediaItem.findFirstOrThrow({ where: { title } });
      await prisma.comicDetail.create({ data: { mediaItemId: id, seriesName: title } });
    };
    await addManga("Naruto", { copies: { create: [{ format: "Paperback", volumes: [0, 1, 2] }] } });
    await addManga("The Promised Neverland");
    await addManga("Naoki Urasawa's Monster", { titleOverride: "Monster" });
    await addManga("A Silent Voice");

    const page = await fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "MANGA", sort: "title" });

    expect(titles(page)).toEqual(["Naoki Urasawa's Monster", "Naruto", "The Promised Neverland", "A Silent Voice"]);
    expect(page.entries[1]?.copies[0]?.volumes).toEqual([0, 1, 2]);
  });

  it("sorts games by series and original date, with one IGDB can't place joining by its title", async () => {
    const addGame = async (title: string, year: number, seriesName: string | null, originalYear?: number) => {
      await addEntry(userId, title, {});
      await prisma.mediaItem.updateMany({
        where: { title },
        data: {
          mediaType: "GAME",
          seriesName,
          releaseDate: new Date(`${year}-01-01`),
          originalReleaseDate: originalYear ? new Date(`${originalYear}-01-01`) : null,
        },
      });
    };
    await addGame("Halo 2", 2004, "Halo");
    await addGame("Halo Collection", 2014, "");
    await addGame("Halo Anniversary", 2011, "Halo", 2001);
    await addGame("Halo: Combat Evolved", 2001, "Halo");
    await addGame("Grandia", 1997, null);

    const page = await fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "GAME", sort: "title" });

    expect(titles(page)).toEqual(["Grandia", "Halo: Combat Evolved", "Halo Anniversary", "Halo 2", "Halo Collection"]);
  });

  it("keeps a movie series together, following the user's own series and place", async () => {
    const addFilm = async (
      title: string,
      year: number,
      seriesName: string,
      entry: { seriesOverride?: string; seriesPosition?: number } = {},
    ) => {
      await addEntry(userId, title, entry);
      await prisma.mediaItem.updateMany({ where: { title }, data: { seriesName, releaseDate: new Date(`${year}-01-01`) } });
    };
    await addFilm("Alien", 1979, "Alien");
    await addFilm("Alien Resurrection", 1997, "Alien");
    await addFilm("Aliens", 1986, "Alien");
    await addFilm("Alien Nation", 1988, "Alien", { seriesOverride: "" });
    await addFilm("Prey", 2022, "", { seriesOverride: "Alien", seriesPosition: 2 });

    const page = await fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "MOVIE", sort: "title" });

    expect(titles(page)).toEqual(["Alien", "Prey", "Aliens", "Alien Resurrection", "Alien Nation"]);
  });

  it("files a comic by its sort title, but keeps it with its series in the series sort", async () => {
    await addEntry(userId, "Annual", { seriesOverride: "Batman", sortTitle: "Zatanna" }, "COMIC");
    await addEntry(userId, "Hush", { seriesOverride: "Batman" }, "COMIC");
    await addEntry(userId, "Saga", { seriesOverride: "Saga" }, "COMIC");
    const show = async (sort: CatalogSort) =>
      titles(await fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "COMIC", sort }));

    expect(await show("title")).toEqual(["Hush", "Saga", "Annual"]);
    expect(await show("series")).toEqual(["Annual", "Hush", "Saga"]);
  });

  it("keeps TV shows of one series together, oldest first", async () => {
    const addShow = async (title: string, year: number, entry: { seriesOverride?: string } = {}) => {
      const releaseDate = new Date(`${year}-01-01`);
      const mediaItem = { create: { source: "TMDB" as const, externalId: `${title}-${year}`, mediaType: "TV" as const, title, releaseDate } };
      await prisma.userMediaProgress.create({ data: { ...entry, user: { connect: { id: userId } }, mediaItem } });
    };
    await addShow("Teenage Mutant Ninja Turtles", 2003);
    await addShow("Teenage Mutant Ninja Turtles", 1987);
    await addShow("The Adventures of Super Mario Bros. 3", 1990);
    await addShow("The Super Mario Bros. Super Show!", 1989);
    await addShow("The Hardy Boys", 2020);
    await addShow("The Boys", 2019);
    await addShow("Gen V", 2023, { seriesOverride: "The Boys" });

    const page = await fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "TV", sort: "title" });

    expect(page.entries.map(({ mediaItem }) => `${mediaItem.title} ${mediaItem.releaseDate?.slice(0, 4)}`)).toEqual([
      "The Boys 2019",
      "Gen V 2023",
      "The Hardy Boys 2020",
      "The Super Mario Bros. Super Show! 1989",
      "The Adventures of Super Mario Bros. 3 1990",
      "Teenage Mutant Ninja Turtles 1987",
      "Teenage Mutant Ninja Turtles 2003",
    ]);
  });

  it("files stand-up shows under the comic, in release order with sets kept together", async () => {
    const addShow = async (title: string, date: string, comic: string, seriesName = "", entry = {}) => {
      await addEntry(userId, title, entry);
      const { id } = await prisma.mediaItem.findFirstOrThrow({ where: { title } });
      await prisma.mediaItem.update({
        where: { id },
        data: { releaseDate: new Date(date), seriesName, genres: ["Comedy"] },
      });
      await prisma.credit.create({ data: { mediaItemId: id, kind: "CAST", name: comic, role: "Self", position: 1 } });
    };
    const evening = "An Evening with Kevin Smith";
    await addShow("Eddie Izzard: Circle", "2002-11-18", "Eddie Izzard");
    await addShow("Eddie Izzard: Definite Article", "1996-10-21", "Eddie Izzard");
    await addShow("Kevin Smith: Burn in Hell", "2005-01-01", "Kevin Smith");
    await addShow("Sold Out: A Threevening with Kevin Smith", "2008-10-22", "Kevin Smith", evening);
    await addShow(evening, "2002-12-17", "Kevin Smith", evening);
    await addShow("Eddie Izzard: Glorious", "1997-11-17", "Eddie Izzard", "", { seriesOverride: "" });
    await addEntry(userId, "Joker");
    await addEntry(userId, "Labyrinth");

    const page = await fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "MOVIE", sort: "title" });

    expect(titles(page)).toEqual([
      "Eddie Izzard: Definite Article",
      "Eddie Izzard: Circle",
      "Eddie Izzard: Glorious",
      "Joker",
      evening,
      "Sold Out: A Threevening with Kevin Smith",
      "Kevin Smith: Burn in Hell",
      "Labyrinth",
    ]);
  });

  it("keeps The Lord of the Rings after The Hobbit in the books", async () => {
    for (const title of ["The Lord of the Rings", "Horns", "The Hobbit"]) await addEntry(userId, title, {}, "BOOK");
    await prisma.mediaItem.updateMany({ where: { title: { not: "Horns" } }, data: { creator: "J.R.R. Tolkien" } });

    const page = await fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "BOOK", sort: "title" });

    expect(titles(page)).toEqual(["The Hobbit", "The Lord of the Rings", "Horns"]);
  });

  it("sorts books by author, keeping Goosebumps in series order", async () => {
    const addBook = async (title: string, creator: string | null) => {
      await addEntry(userId, title, {}, "BOOK");
      await prisma.mediaItem.updateMany({ where: { title }, data: { creator } });
    };
    await addBook("Goosebumps - Bride of the Living Dummy", "Robert Lawrence Stine");
    await addBook("Give Yourself Goosebumps - Diary of a Mad Mummy", "Robert Lawrence Stine");
    await addBook("Monster Blood", "R. L. Stine");
    await addBook("The Barking Ghost: Goosebumps #32", "Robert Lawrence Stine");
    await addBook("Caliban's War (The Expanse, Book 2)", "James S. A. Corey");
    await addBook("The Expanse #1: Leviathan Wakes", "James S. A. Corey and Someone Else");
    await addBook("Beowulf", null);
    await addBook("The Lord of the Rings", "J.R.R. Tolkien");
    await addBook("The Hobbit", "J. R. R. Tolkien");
    await addBook("Horns", "Joe Hill");

    const page = await fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "BOOK", sort: "author" });

    expect(titles(page)).toEqual([
      "Leviathan Wakes",
      "Caliban's War",
      "Horns",
      "Monster Blood",
      "The Barking Ghost",
      "Diary of a Mad Mummy",
      "Bride of the Living Dummy",
      "The Hobbit",
      "The Lord of the Rings",
      "Beowulf",
    ]);
  });

  it("finds books by the author's stored or displayed name, in Books only", async () => {
    await addEntry(userId, "Monster Blood", {}, "BOOK");
    await addEntry(userId, "Horns", {}, "BOOK");
    await addEntry(userId, "Halo", {}, "GAME");
    await prisma.mediaItem.updateMany({ where: { title: { not: "Horns" } }, data: { creator: "Robert Lawrence Stine" } });
    const search = async (mediaType: MediaType, q: string) =>
      titles(await fetchCatalogPage(userId, { ownership: "OWNED", mediaType, q }));

    expect(await search("BOOK", "r.l. stine")).toEqual(["Monster Blood"]);
    expect(await search("BOOK", "Lawrence")).toEqual(["Monster Blood"]);
    expect(await search("BOOK", "horn")).toEqual(["Horns"]);
    expect(await search("BOOK", "Tolkien")).toEqual([]);
    expect(await search("GAME", "Stine")).toEqual([]);
  });

  it("pages through the title sort in order, even after the cursor's entry leaves the list", async () => {
    const padded = (index: number) => String(index).padStart(3, "0");
    const total = CATALOG_PAGE_SIZE + 5;
    for (let index = 0; index < total; index += 1) {
      await addEntry(userId, `${index % 2 ? "The " : ""}Title ${padded(index)}`);
    }

    const first = await fetchCatalogPage(userId, { ownership: "OWNED", sort: "title" });
    const cursor = first.nextCursor!;
    await prisma.userMediaProgress.update({ where: { id: cursor }, data: { ownership: "WISHLIST" } });
    const second = await fetchCatalogPage(userId, { ownership: "OWNED", sort: "title" }, cursor);

    const numbers = [...titles(first), ...titles(second)].map((title) => title.slice(-3));
    expect(numbers).toEqual(Array.from({ length: total }, (_, index) => padded(index)));
    expect(second.nextCursor).toBeNull();
  });

  it("says it lost its place when a title sort cursor is deleted or another user's", async () => {
    await addEntry(userId, "Dune");
    await addEntry(otherUserId, "Alien");
    const { id: othersId } = await prisma.userMediaProgress.findFirstOrThrow({ where: { userId: otherUserId } });

    for (const cursor of ["deleted", othersId]) {
      const page = await fetchCatalogPage(userId, { ownership: "OWNED", sort: "title" }, cursor);
      expect(page).toEqual({ entries: [], nextCursor: null, hasLostPlace: true });
    }
  });

  it.each(["recent", "rating", "title", "released"] as const)("tells a deleted cursor from the end of the list by %s", async (sort) => {
    for (const title of ["Alien", "Dune", "Heat"]) await addEntry(userId, title);
    const { entries } = await fetchCatalogPage(userId, { ownership: "OWNED", sort });
    const last = entries.at(-1)!.id;

    const atTheEnd = await fetchCatalogPage(userId, { ownership: "OWNED", sort }, last);
    await prisma.userMediaProgress.delete({ where: { id: last } });
    const afterDeletion = await fetchCatalogPage(userId, { ownership: "OWNED", sort }, last);

    expect(atTheEnd.hasLostPlace).toBeUndefined();
    expect(afterDeletion).toEqual({ entries: [], nextCursor: null, hasLostPlace: true });
  });

  it("keeps the places the user chose in a series when a search leaves some of it out", async () => {
    const addFilm = async (title: string, year: number, seriesPosition?: number) => {
      await addEntry(userId, title, { seriesOverride: "Saga", seriesPosition });
      await prisma.mediaItem.updateMany({ where: { title }, data: { releaseDate: new Date(`${year}-01-02`) } });
    };
    await addFilm("First", 1990);
    await addFilm("Second Part", 1991);
    await addFilm("Third Part", 1992);
    await addFilm("Late Part", 1999, 2);

    const whole = await fetchCatalogPage(userId, { ownership: "OWNED", sort: "title" });
    const found = await fetchCatalogPage(userId, { ownership: "OWNED", sort: "title", q: "part" });

    expect(titles(whole)).toEqual(["First", "Late Part", "Second Part", "Third Part"]);
    expect(titles(found)).toEqual(["Late Part", "Second Part", "Third Part"]);
  });

  it("returns more than one page when a list refreshes all it has loaded", async () => {
    const count = CATALOG_PAGE_SIZE + 5;
    for (let index = 0; index < count; index += 1) await addEntry(userId, `Title ${index}`);

    const all = await fetchCatalogPage(userId, { ownership: "OWNED" }, undefined, count);
    const tooFew = await fetchCatalogPage(userId, { ownership: "OWNED" }, undefined, 1);

    expect(all.entries).toHaveLength(count);
    expect(all.nextCursor).toBeNull();
    expect(tooFew.entries).toHaveLength(CATALOG_PAGE_SIZE);
  });

  it("pages through tied entries without repeating or skipping any", async () => {
    const createdAt = new Date("2026-01-01T00:00:00Z");
    const total = CATALOG_PAGE_SIZE + 5;
    for (let index = 0; index < total; index += 1) await addEntry(userId, `Title ${index}`, { createdAt });

    const first = await fetchCatalogPage(userId, { ownership: "OWNED" });
    const second = await fetchCatalogPage(userId, { ownership: "OWNED" }, first.nextCursor!);

    expect(first.entries).toHaveLength(CATALOG_PAGE_SIZE);
    expect(second.nextCursor).toBeNull();
    expect(new Set([...titles(first), ...titles(second)]).size).toBe(total);
  });
});

describe("fetchCatalogStats", () => {
  it("counts only the user's own entries in the requested list", async () => {
    await addEntry(userId, "Film");
    await addEntry(userId, "Novel", {}, "BOOK");
    await addEntry(userId, "Game", {}, "GAME");
    await addEntry(userId, "Wanted", { ownership: "WISHLIST" });
    await addEntry(otherUserId, "Someone else's");

    const stats = await fetchCatalogStats(userId, "OWNED");

    expect(stats.byMediaType).toEqual({ MOVIE: 1, TV: 0, GAME: 1, BOOK: 1, COMIC: 0, MANGA: 0 });
  });
});

describe("fetchCatalogPage sorted by a table's column", () => {
  const sorted = async (sort: CatalogSort, descending = false, mediaType: MediaType = "BOOK") =>
    titles(await fetchCatalogPage(userId, { ownership: "OWNED", mediaType, sort, descending }));

  it("reads copies, with blanks last either way", async () => {
    await addEntry(userId, "Long", { copies: { create: { pageCount: 816 } } }, "BOOK");
    await addEntry(userId, "Unknown", {}, "BOOK");
    await addEntry(userId, "Short", { copies: { create: { pageCount: 90 } } }, "BOOK");

    expect(await sorted("pages")).toEqual(["Short", "Long", "Unknown"]);
    expect(await sorted("pages", true)).toEqual(["Long", "Short", "Unknown"]);
  });

  it("goes on after the first page without repeating", async () => {
    const count = CATALOG_PAGE_SIZE + 2;
    for (let index = 0; index < count; index += 1) {
      await addEntry(userId, `Book ${index}`, { copies: { create: { pageCount: index + 1 } } }, "BOOK");
    }
    const params = { ownership: "OWNED", mediaType: "BOOK", sort: "pages", descending: true } as const;

    const first = await fetchCatalogPage(userId, params);
    const second = await fetchCatalogPage(userId, params, first.nextCursor!);

    expect(titles(first)[0]).toBe(`Book ${count - 1}`);
    expect(titles(second)).toEqual(["Book 1", "Book 0"]);
  });

  it("runs titles and manga series from Z to A", async () => {
    await addEntry(userId, "Akira", {}, "MANGA");
    await addEntry(userId, "Naruto", {}, "MANGA");

    expect(await sorted("title", true, "MANGA")).toEqual(["Naruto", "Akira"]);
    expect(await sorted("series", true, "MANGA")).toEqual(["Naruto", "Akira"]);
  });
});

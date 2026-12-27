import type { Prisma } from "@prisma/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { lookupIsbn, lookupVerseDbVolume, searchMedia } = vi.hoisted(() => ({
  lookupIsbn: vi.fn(),
  lookupVerseDbVolume: vi.fn(),
  searchMedia: vi.fn(),
}));
vi.mock("@/lib/external-apis", () => ({ searchMedia }));
vi.mock("@/lib/external-apis/openlibrary", () => ({ lookupIsbn, fetchOpenLibraryEditionRecord: async () => null }));
vi.mock("@/lib/external-apis/versedb", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/external-apis/versedb")>()),
  lookupVerseDbVolume,
}));

import { checkOwnership } from "@/lib/ownership-check";
import { prisma } from "@/lib/prisma";
import type { MediaType } from "@/types/media";

const UPC = "025192354625";
const ISBN = "9780261103573";
const upcFetch = vi.fn<typeof fetch>();
let userId: string;

async function save(mediaType: MediaType, title: string, year: number, entry: Partial<Prisma.UserMediaProgressCreateInput> = {}) {
  const mediaItem = { source: "TMDB", externalId: `${title}-${year}`, mediaType, title, releaseDate: new Date(`${year}-06-01`) } as const;
  await prisma.userMediaProgress.create({
    data: { ...entry, user: { connect: { id: userId } }, mediaItem: { create: mediaItem } },
  });
}
const result = (mediaType: MediaType, title: string, year: number, fields = {}) => ({
  source: "TMDB",
  externalId: `${title}-${year}`,
  mediaType,
  title,
  releaseDate: `${year}-06-01`,
  creator: null,
  genres: [],
  ...fields,
});
const productIs = (title: string) => upcFetch.mockResolvedValue(Response.json({ items: [{ title }] }));

beforeEach(async () => {
  const user = await prisma.user.create({ data: { email: "collector@example.com", passwordHash: "unused" } });
  userId = user.id;
  upcFetch.mockReset();
  searchMedia.mockReset().mockResolvedValue([]);
  lookupIsbn.mockReset().mockResolvedValue(null);
  lookupVerseDbVolume.mockReset().mockResolvedValue([]);
  vi.stubGlobal("fetch", upcFetch);
});
afterEach(() => vi.unstubAllGlobals());

describe("checkOwnership", () => {
  it("answers from a copy's barcode without a lookup", async () => {
    await save("MOVIE", "Alien", 1979, { copies: { create: { format: "DVD", barcode: UPC } } });

    const answer = await checkOwnership(userId, UPC, "MOVIE");

    expect(answer).toMatchObject({ verdict: "owned", titles: [{ title: "Alien (DVD)" }] });
    expect(upcFetch).not.toHaveBeenCalled();
  });

  it("finds a disc by title and names the formats owned", async () => {
    await save("MOVIE", "Alien", 1979, { copies: { create: { format: "DVD" } } });
    productIs("Alien [Blu-ray] [1979]");
    searchMedia.mockResolvedValue([result("MOVIE", "Alien", 1979), result("MOVIE", "Aliens", 1986)]);

    const answer = await checkOwnership(userId, UPC, "MOVIE");

    expect(answer).toMatchObject({ verdict: "owned", titles: [{ title: "Alien (1979)", copies: ["DVD"] }] });
    expect(await prisma.scannedBarcode.count()).toBe(0);
  });

  it("says a title isn't in the vault, and that it's on the wishlist", async () => {
    await save("MOVIE", "Alien", 1979, { ownership: "WISHLIST" });
    productIs("Alien [Blu-ray]");
    searchMedia.mockResolvedValue([result("MOVIE", "Alien", 1979)]);

    expect(await checkOwnership(userId, UPC, "MOVIE")).toEqual({
      verdict: "missing",
      scanned: "Alien (1979)",
      titles: [],
      wanted: ["Alien"],
    });
  });

  it("isn't sure when films share the title", async () => {
    await save("MOVIE", "King Kong", 1933);
    productIs("King Kong [DVD]");
    searchMedia.mockResolvedValue([result("MOVIE", "King Kong", 2005), result("MOVIE", "King Kong", 1933)]);

    expect(await checkOwnership(userId, UPC, "MOVIE")).toMatchObject({
      verdict: "maybe",
      scanned: "King Kong",
      titles: [{ title: "King Kong (1933)" }],
    });
  });

  it("finds a title added by hand that no catalog has", async () => {
    await save("GAME", "Game Genie", 1990);
    productIs("Game Genie - NES");

    expect(await checkOwnership(userId, UPC, "GAME")).toMatchObject({ verdict: "maybe", titles: [{ title: "Game Genie (1990)" }] });
  });

  it.each([
    ["Season 2", "part", "Season 2"],
    ["Season 1", "owned", undefined],
    ["The Complete Series", "part", "Complete series"],
  ])("compares seasons: %s", async (season, verdict, missingPart) => {
    await save("TV", "The Office", 2005, { copies: { create: { format: "DVD", seasons: [1] } } });
    productIs(`The Office: ${season} [DVD]`);
    searchMedia.mockResolvedValue([result("TV", "The Office", 2005)]);

    const answer = await checkOwnership(userId, UPC, "TV");

    expect(answer.verdict).toBe(verdict);
    expect(answer.missingPart).toBe(missingPart);
  });

  it.each([
    [3, "owned"],
    [4, "part"],
    [undefined, "maybe"],
  ])("compares manga volumes: %s", async (volumeNumber, verdict) => {
    await save("MANGA", "Naruto", 1999, { copies: { create: { volumes: [1, 2, 3] } } });
    lookupVerseDbVolume.mockResolvedValue([result("MANGA", "Naruto", 1999, { volumeNumber })]);

    expect((await checkOwnership(userId, ISBN, "MANGA")).verdict).toBe(verdict);
  });

  it("isn't sure of a book that is likely the same one under a longer title", async () => {
    await save("BOOK", "Dracula", 1897);
    lookupIsbn.mockResolvedValue(result("BOOK", "Dracula: A Novel", 2003));

    expect((await checkOwnership(userId, ISBN, "BOOK")).verdict).toBe("maybe");
  });

  it("says when nobody knows the barcode", async () => {
    upcFetch.mockResolvedValue(new Response("", { status: 404 }));

    expect((await checkOwnership(userId, UPC, "MOVIE")).verdict).toBe("unknown");
  });
});

import type { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { withSavedTitles } from "@/lib/saved-titles";
import type { UnifiedSearchResult } from "@/types/media";

let userId: string;

async function save(item: Partial<Prisma.MediaItemCreateInput>, entry: object = {}) {
  const mediaItem = { source: "TMDB", externalId: "1", mediaType: "MOVIE", title: "Alien", ...item } as const;
  await prisma.userMediaProgress.create({
    data: { user: { connect: { id: userId } }, mediaItem: { create: mediaItem }, ...entry },
  });
}
const result = (fields: Partial<UnifiedSearchResult>): UnifiedSearchResult => ({
  source: "TMDB",
  externalId: "1",
  mediaType: "MOVIE",
  title: "Alien",
  releaseDate: "1979-05-25",
  coverUrl: null,
  overview: null,
  genres: [],
  creator: null,
  ...fields,
});
const savedOf = async (fields: Partial<UnifiedSearchResult>) => (await withSavedTitles(userId, [result(fields)]))[0]?.saved;

beforeEach(async () => {
  const user = await prisma.user.create({ data: { email: "collector@example.com", passwordHash: "unused" } });
  userId = user.id;
});

describe("withSavedTitles", () => {
  it("lists the formats of a title in the vault", async () => {
    await save({}, { copies: { create: [{ format: "DVD" }, { format: "4K UHD", edition: "Steelbook" }] } });

    const saved = await savedOf({});

    expect(saved).toMatchObject({ ownership: "OWNED", isByTitle: false });
    expect(saved?.copies.toSorted()).toEqual(["4K UHD · Steelbook", "DVD"]);
  });

  it("finds the same title under another id, and says it only went by title", async () => {
    await save({ externalId: "by-hand", source: "MANUAL", releaseDate: new Date("1979-06-01") });

    expect(await savedOf({})).toMatchObject({ isByTitle: true });
  });

  it.each([
    ["a remake from another year", { externalId: "2", releaseDate: "2005-01-01" }],
    ["another type", { externalId: "2", mediaType: "GAME" as const }],
    ["another title", { externalId: "2", title: "Aliens" }],
  ])("leaves out %s", async (_case, fields) => {
    await save({ releaseDate: new Date("1979-05-25") });

    expect(await savedOf(fields)).toBeUndefined();
  });

  it("tells apart books by different authors, and ignores loosely similar titles", async () => {
    await save({ mediaType: "BOOK", source: "OPENLIBRARY", title: "It", creator: "Stephen King" });
    const book = { mediaType: "BOOK", source: "OPENLIBRARY", externalId: "2" } as const;

    expect(await savedOf({ ...book, title: "It", creator: "King, Stephen" })).toMatchObject({ isByTitle: true });
    expect(await savedOf({ ...book, title: "It", creator: "Alexa Chung" })).toBeUndefined();
    expect(await savedOf({ ...book, title: "It: A Novel", creator: "Stephen King" })).toBeUndefined();
  });

  it("says when a title is on the wishlist, and never shows another user's", async () => {
    await save({}, { ownership: "WISHLIST" });
    const stranger = await prisma.user.create({ data: { email: "other@example.com", passwordHash: "unused" } });

    expect(await savedOf({})).toMatchObject({ ownership: "WISHLIST" });
    expect((await withSavedTitles(stranger.id, [result({})]))[0]?.saved).toBeUndefined();
  });
});

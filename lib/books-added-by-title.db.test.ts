import { beforeEach, describe, expect, it } from "vitest";
import { withBooksAddedByTitle } from "@/lib/books-added-by-title";
import { prisma } from "@/lib/prisma";
import type { UnifiedSearchResult } from "@/types/media";

const edition: UnifiedSearchResult = {
  source: "OPENLIBRARY",
  externalId: "OL1M",
  mediaType: "BOOK",
  title: "Goosebumps: Monster Blood",
  releaseDate: "1995-01-01",
  coverUrl: null,
  overview: null,
  genres: [],
  creator: null,
  isbn: "9780590453677",
};
let userId: string;

async function addEntry(item: object = {}, entry: object = {}) {
  const { id } = await prisma.userMediaProgress.create({
    data: {
      user: { connect: { id: userId } },
      mediaItem: {
        create: {
          source: "OPENLIBRARY",
          externalId: "OL1W",
          mediaType: "BOOK",
          title: "Monster Blood",
          creator: "R. L. Stine",
          ...item,
        },
      },
      ...entry,
    },
  });
  return id;
}

beforeEach(async () => {
  userId = (await prisma.user.create({ data: { email: "collector@example.com", passwordHash: "unused" } })).id;
});

describe("withBooksAddedByTitle", () => {
  it("puts the user's book before the printing a scan found, and leaves other lists alone", async () => {
    const ownedEntryId = await addEntry({}, { copies: { create: { format: "Paperback" } } });
    const other = { ...edition, title: "Monster Blood II" };

    const lists = await withBooksAddedByTitle(userId, [[edition], [other], null]);

    expect(lists).toEqual([[expect.objectContaining({ externalId: "OL1W", ownedEntryId }), edition], [other], null]);
  });

  it.each([
    ["a book that has its own ISBN", { isbn: "9780590453677" }, {}],
    ["a book whose copy has another ISBN", {}, { copies: { create: { barcode: "9780590494458" } } }],
    ["a wishlist book", {}, { ownership: "WISHLIST" }],
    ["a comic", { mediaType: "COMIC" }, {}],
    ["a book added by hand", { source: "MANUAL" }, {}],
  ])("doesn't offer %s", async (_name, item, entry) => {
    await addEntry(item, entry);

    expect(await withBooksAddedByTitle(userId, [[edition]])).toEqual([[edition]]);
  });

  it("doesn't offer someone else's book", async () => {
    await addEntry();

    expect(await withBooksAddedByTitle("someone-else", [[edition]])).toEqual([[edition]]);
  });
});

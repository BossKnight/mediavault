import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUserId = vi.hoisted(() => vi.fn());
vi.mock("@/lib/session", () => ({ getCurrentUserId }));

import { GET } from "@/app/api/catalog/[id]/isbn-matches/route";
import { prisma } from "@/lib/prisma";
import type { OwnershipStatus } from "@/types/media";

const ISBN_10 = "0590934775";
const ISBN_13 = "9780590934770";

interface Book {
  isbn?: string;
  barcodes?: (string | null)[];
  titleOverride?: string;
  ownership?: OwnershipStatus;
}

async function addBook(userId: string, title: string, { isbn, barcodes = [null], ...entry }: Book = {}): Promise<string> {
  const { id } = await prisma.userMediaProgress.create({
    data: {
      ...entry,
      user: { connect: { id: userId } },
      mediaItem: {
        create: { source: "OPENLIBRARY", mediaType: "BOOK", externalId: `${userId}:${title}`, title, isbn },
      },
      copies: { create: barcodes.map((barcode) => ({ format: "Paperback", barcode })) },
    },
  });
  return id;
}

const load = (id: string, isbn: string) =>
  GET(new Request(`http://localhost/api/catalog/${id}/isbn-matches?${new URLSearchParams({ isbn })}`), {
    params: Promise.resolve({ id }),
  });

const matchesOf = async (id: string, isbn: string) => (await load(id, isbn)).json();

const addUser = async (email: string) => (await prisma.user.create({ data: { email, passwordHash: "unused" } })).id;

let userId: string;

beforeEach(async () => {
  userId = await addUser("collector@example.com");
  getCurrentUserId.mockReset().mockResolvedValue(userId);
});

describe("GET /api/catalog/[id]/isbn-matches", () => {
  it("names another book with the ISBN in either form, as the user sees it", async () => {
    const id = await addBook(userId, "Edited");
    await addBook(userId, "Provider's name", { barcodes: [ISBN_10], titleOverride: "Please Don't Feed the Vampire!" });

    expect(await matchesOf(id, ISBN_13)).toEqual({ titles: ["Please Don't Feed the Vampire!"] });
    expect(await matchesOf(id, ISBN_10)).toEqual({ titles: ["Please Don't Feed the Vampire!"] });
  });

  it("finds a book whose ISBN came with its title", async () => {
    const id = await addBook(userId, "Edited");
    await addBook(userId, "Scanned", { isbn: ISBN_13 });

    expect(await matchesOf(id, ISBN_10)).toEqual({ titles: ["Scanned"] });
  });

  it("ignores a title's ISBN once every copy has another", async () => {
    const id = await addBook(userId, "Edited");
    await addBook(userId, "Corrected", { isbn: ISBN_13, barcodes: ["9780553573404", "9780553103540"] });

    expect(await matchesOf(id, ISBN_13)).toEqual({ titles: [] });
  });

  it("leaves out the book itself, the wishlist and other people's books", async () => {
    const id = await addBook(userId, "Edited", { barcodes: [ISBN_10, ISBN_13] });
    await addBook(userId, "Wanted", { isbn: ISBN_13, ownership: "WISHLIST" });
    await addBook(await addUser("someone@example.com"), "Theirs", { barcodes: [ISBN_10] });

    expect(await matchesOf(id, ISBN_10)).toEqual({ titles: [] });
  });

  it("returns 400 for a number that isn't an ISBN", async () => {
    const id = await addBook(userId, "Edited");

    expect((await load(id, "")).status).toBe(400);
    expect((await load(id, "0590934776")).status).toBe(400);
  });

  it("returns 404 for an unknown entry or someone else's", async () => {
    const id = await addBook(userId, "Edited");
    expect((await load("missing", ISBN_10)).status).toBe(404);

    getCurrentUserId.mockResolvedValue("someone-else");
    expect((await load(id, ISBN_10)).status).toBe(404);
  });

  it("returns 401 when signed out", async () => {
    getCurrentUserId.mockResolvedValue(null);

    expect((await load("any", ISBN_10)).status).toBe(401);
  });
});

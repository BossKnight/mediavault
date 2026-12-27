import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fillEntryPrintings, fillMissingPrintings } from "@/lib/book-printing";
import { catalogEntryInclude } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

const PAPERBACK = "9780553573404";
const HARDCOVER = "9780553103540";
const ADDED = new Date("2026-01-01T22:00:00Z");
const NOT_DUE = new Date("2026-01-10T13:00:00Z");
const editions: Record<string, object> = {
  [PAPERBACK]: { publishers: [{ name: "Bantam Books" }], number_of_pages: 835, publish_date: "1997" },
  [HARDCOVER]: { publishers: [{ name: "Bantam Spectra" }], number_of_pages: 694, publish_date: "August 1996" },
};
const PAPERBACK_PRINTING = { publisher: "Bantam Books", pageCount: 835, publicationDate: "1997" };

const ORIGIN = { country: "United States", language: "en" };

let record: object;
let asked: string[];
let whileLookingUp: () => Promise<unknown>;

async function addBook(
  copies: Prisma.CopyCreateWithoutProgressInput[],
  item: Partial<Prisma.MediaItemCreateInput> = {},
  ownership: "OWNED" | "WISHLIST" = "OWNED",
) {
  const { id } = await prisma.userMediaProgress.create({
    data: {
      ownership,
      user: { create: { email: "collector@example.com", passwordHash: "unused" } },
      mediaItem: {
        create: { source: "OPENLIBRARY", externalId: "OL1W", mediaType: "BOOK", title: "A Game of Thrones", ...item },
      },
      copies: { create: copies.map((copy) => ({ createdAt: ADDED, ...copy })) },
    },
  });
  return id;
}
const load = (id: string) => prisma.userMediaProgress.findUniqueOrThrow({ where: { id }, include: catalogEntryInclude });

beforeEach(() => {
  record = { publish_country: "nyu", languages: [{ key: "/languages/eng" }], by_statement: "translated by A. Person" };
  asked = [];
  whileLookingUp = async () => {};
  vi.stubEnv("GOOGLE_BOOKS_API_KEY", "");
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const key = new URL(input).searchParams.get("bibkeys")!;
    const isbn = key.replace("ISBN:", "");
    asked.push(isbn);
    await whileLookingUp();
    if (new URL(input).searchParams.get("jscmd") === "details") return Response.json({ [key]: { details: record } });
    return Response.json(editions[isbn] ? { [key]: editions[isbn] } : {});
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("fillEntryPrintings", () => {
  it("gives two copies of one book the details of their own printings", async () => {
    const id = await addBook([{ barcode: PAPERBACK }, { barcode: HARDCOVER, createdAt: NOT_DUE }]);

    const filled = await fillEntryPrintings(await load(id));

    const expected = [
      PAPERBACK_PRINTING,
      { publisher: "Bantam Spectra", pageCount: 694, publicationDate: "1996-08" },
    ];
    expect(filled.copies).toMatchObject(expected);
    expect((await load(id)).copies).toMatchObject(expected);
  });

  it("keeps what the user typed and fills only the blanks", async () => {
    const id = await addBook([{ barcode: PAPERBACK, publisher: "My publisher", publicationDate: "1998" }]);

    await fillEntryPrintings(await load(id));

    expect((await load(id)).copies).toMatchObject([
      { publisher: "My publisher", pageCount: 835, publicationDate: "1998" },
    ]);
  });

  it("doesn't replace something saved while it was looking", async () => {
    const id = await addBook([{ barcode: PAPERBACK }]);
    whileLookingUp = () => prisma.copy.updateMany({ data: { publisher: "Typed meanwhile" } });

    await fillEntryPrintings(await load(id));

    expect((await load(id)).copies).toMatchObject([{ publisher: "Typed meanwhile", pageCount: null }]);
  });

  it("returns the entry as saved when the lookup fails", async () => {
    const id = await addBook([{ barcode: PAPERBACK }]);
    whileLookingUp = () => Promise.reject(new Error("offline"));
    const entry = await load(id);

    expect(await fillEntryPrintings(entry)).toEqual(entry);
  });

  it("doesn't look up a book with no ISBN, or one added by hand", async () => {
    const id = await addBook([{ format: "Paperback" }]);
    await fillEntryPrintings(await load(id));
    await prisma.mediaItem.updateMany({ data: { source: "MANUAL", isbn: PAPERBACK } });
    await fillEntryPrintings(await load(id));

    expect(asked).toEqual([]);
  });
});

describe("fillMissingPrintings", () => {
  it("looks up a book with no details on any day, by the title's ISBN if the copy has none", async () => {
    const id = await addBook([{ barcode: "07678300599057260" }], { isbn: PAPERBACK });

    expect(await fillMissingPrintings(NOT_DUE)).toEqual({ checked: 1, updated: 1 });
    expect((await load(id)).copies).toMatchObject([PAPERBACK_PRINTING]);
  });

  it("leaves complete books alone, and partly filled ones until they're due", async () => {
    await addBook([{ barcode: PAPERBACK, ...PAPERBACK_PRINTING, ...ORIGIN, pageCount: null }]);

    expect(await fillMissingPrintings(NOT_DUE)).toEqual({ checked: 0, updated: 0 });
    expect(await fillMissingPrintings(ADDED)).toEqual({ checked: 1, updated: 1 });
    expect(await fillMissingPrintings(ADDED)).toEqual({ checked: 0, updated: 0 });
  });

  it("gives a book saved before they were kept its language, country and translators on any day", async () => {
    const id = await addBook([{ barcode: PAPERBACK, ...PAPERBACK_PRINTING }]);

    expect(await fillMissingPrintings(NOT_DUE)).toEqual({ checked: 1, updated: 1 });
    expect((await load(id)).copies).toMatchObject([{ ...ORIGIN, translators: ["A. Person"] }]);
  });

  it("keeps a translator the user typed", async () => {
    const id = await addBook([{ barcode: PAPERBACK, translators: ["My Translator"] }]);

    await fillMissingPrintings(NOT_DUE);

    expect((await load(id)).copies).toMatchObject([{ ...ORIGIN, translators: ["My Translator"] }]);
  });

  it("skips the wishlist", async () => {
    await addBook([{ barcode: PAPERBACK }], {}, "WISHLIST");

    expect(await fillMissingPrintings(ADDED)).toEqual({ checked: 0, updated: 0 });
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchByIsbn } from "@/lib/barcode-lookup";

const ISBN = "9780553286281";
const BANTAM_BARCODE = "07678300595228628";
let record: object | null;

beforeEach(() => {
  record = null;
  vi.stubEnv("GOOGLE_BOOKS_API_KEY", "");
  vi.stubEnv("VERSEDB_API_KEY", "versedb-key");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const url = new URL(input);
    if (url.hostname === "versedb.com") return new Response(null, { status: 404 });
    if (url.searchParams.get("jscmd") === "data") {
      return Response.json({ [`ISBN:${ISBN}`]: { key: "/books/OL1M", title: "Nemesis", cover: { large: "c.jpg" } } });
    }
    if (!record) throw new Error("offline");
    return Response.json({ [`ISBN:${ISBN}`]: { details: record } });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the format of a scanned book", () => {
  it("comes from Open Library's own record of the printing", async () => {
    record = { physical_format: "hardcover" };

    expect(await searchByIsbn(ISBN, "BOOK")).toMatchObject([{ title: "Nemesis", knownFormat: "Hardcover" }]);
  });

  it("is left out when the record only says paperback", async () => {
    record = { physical_format: "paperback" };

    expect((await searchByIsbn(ISBN, "BOOK"))[0]).not.toHaveProperty("knownFormat");
  });

  it("is left out, but the book still found, when the record can't be reached", async () => {
    const [book] = await searchByIsbn(ISBN, "BOOK");

    expect(book).toMatchObject({ title: "Nemesis" });
    expect(book).not.toHaveProperty("knownFormat");
  });

  it("comes from a Bantam barcode when the record doesn't settle it", async () => {
    record = { physical_format: "paperback" };

    expect(await searchByIsbn(BANTAM_BARCODE, "BOOK")).toMatchObject([{ knownFormat: "Mass Market Paperback" }]);
  });

  it("goes by the record when it disagrees with the barcode", async () => {
    record = { physical_format: "paperback", physical_dimensions: "8 x 5.2 x 1 inches" };

    expect(await searchByIsbn(BANTAM_BARCODE, "BOOK")).toMatchObject([{ knownFormat: "Paperback" }]);
  });

  it("is a comic's own when the book is filed as one", async () => {
    record = { physical_format: "paperback" };

    expect(await searchByIsbn(ISBN, "COMIC")).toMatchObject([{ mediaType: "COMIC", knownFormat: "Trade paperback" }]);
  });
});

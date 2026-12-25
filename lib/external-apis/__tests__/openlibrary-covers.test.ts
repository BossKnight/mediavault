import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lookupIsbn } from "@/lib/external-apis/openlibrary";
import type { OpenLibraryEdition } from "@/lib/external-apis/types";

const ISBN = "9780553572605";
const scanned = { title: "BATMAN", subtitle: "KNIGHTFALL", publish_date: "June 1, 1995" };
const shaman = { title: "Batman", subtitle: "Shaman", publish_date: "1995", covers: [1] };
const hardcover = { title: "Batman", subtitle: "knightfall", publish_date: "1994", covers: [2] };
const paperback = { title: "Batman", subtitle: "Knightfall", publish_date: "1995", covers: [-1, 3] };

let ownCover: string | undefined;
let work: { key: string };
let editions: OpenLibraryEdition[];
let editionsStatus: number;
let asked: string[];

beforeEach(() => {
  ownCover = undefined;
  work = { key: "/works/OL1W" };
  editions = [scanned, shaman, hardcover, paperback];
  editionsStatus = 200;
  asked = [];
  vi.stubEnv("GOOGLE_BOOKS_API_KEY", "");
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const { pathname } = new URL(input);
    asked.push(pathname);
    if (pathname === "/books/OL1M.json") return Response.json({ ...scanned, works: [work] });
    if (pathname === "/works/OL1W/editions.json") {
      return Response.json({ entries: editions }, { status: editionsStatus });
    }
    return Response.json({ [`ISBN:${ISBN}`]: { ...scanned, key: "/books/OL1M", cover: { large: ownCover } } });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const coverOf = async () => (await lookupIsbn(ISBN))?.coverUrl;

describe("a cover from another printing", () => {
  it("comes from the closest year with the same full title", async () => {
    expect(await coverOf()).toBe("https://covers.openlibrary.org/b/id/3-L.jpg");
  });

  it("takes any year over none", async () => {
    editions = [{ ...paperback, publish_date: undefined }, hardcover];

    expect(await coverOf()).toBe("https://covers.openlibrary.org/b/id/2-L.jpg");
  });

  it("is never another book's or an audiobook's", async () => {
    editions = [shaman, { ...paperback, physical_format: "Audio CD" }];

    expect(await coverOf()).toBeNull();
  });

  it("isn't looked for when the edition has its own", async () => {
    ownCover = "own.jpg";

    expect(await coverOf()).toBe("own.jpg");
    expect(asked).toEqual(["/api/books"]);
  });

  it("isn't looked for at an address of an unexpected shape", async () => {
    work = { key: "/../search.json" };

    expect(await coverOf()).toBeNull();
    expect(asked).toEqual(["/api/books", "/books/OL1M.json"]);
  });

  it("leaves the book as it was when Open Library fails", async () => {
    editionsStatus = 500;

    expect(await lookupIsbn(ISBN)).toMatchObject({ title: "BATMAN: KNIGHTFALL", coverUrl: null });
  });

  it("leaves the book as it was when Open Library can't be reached", async () => {
    const answer = fetch;
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", async (input: string | URL) => {
      if (String(input).includes("/books/OL1M")) throw new Error("offline");
      return answer(input);
    });

    expect(await lookupIsbn(ISBN)).toMatchObject({ title: "BATMAN: KNIGHTFALL", coverUrl: null });
  });
});

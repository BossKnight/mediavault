import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lookupPrinting } from "@/lib/external-apis/book-printing";

const ISBN = "9780553573404";
const industryIdentifiers = [{ identifier: ISBN }];

let edition: object | null;
let record: object | null;
let volume: object | null;
let openLibraryStatus: number;

beforeEach(() => {
  edition = { publishers: [{ name: "Bantam Books" }], number_of_pages: 835, publish_date: "1997" };
  record = { languages: [{ key: "/languages/eng" }], publish_country: "nyu", by_statement: "translated by Matthew Ward." };
  volume = { publisher: "Bantam", pageCount: 864, publishedDate: "1997-08-04", industryIdentifiers };
  openLibraryStatus = 200;
  vi.stubEnv("GOOGLE_BOOKS_API_KEY", "google-key");
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const url = new URL(input);
    if (url.hostname === "openlibrary.org") {
      const book = url.searchParams.get("jscmd") === "details" ? record && { details: record } : edition;
      return Response.json(book ? { [`ISBN:${ISBN}`]: book } : {}, { status: openLibraryStatus });
    }
    return Response.json({ items: volume ? [{ volumeInfo: volume }] : [] });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("lookupPrinting", () => {
  it("prefers Open Library, with Google's fuller date for the same year", async () => {
    expect(await lookupPrinting(ISBN)).toEqual({
      publisher: "Bantam Books",
      pageCount: 835,
      publicationDate: "1997-08-04",
      country: "United States",
      language: "en",
      translators: ["Matthew Ward"],
    });
  });

  it("takes the language from Google when Open Library's record has none", async () => {
    record = {};
    volume = { language: "fr", industryIdentifiers };

    expect(await lookupPrinting(ISBN)).toMatchObject({ country: null, language: "fr", translators: [] });
  });

  it("keeps Open Library's year when Google's date disagrees", async () => {
    volume = { publishedDate: "2011-03-22", industryIdentifiers };

    expect(await lookupPrinting(ISBN)).toMatchObject({ publicationDate: "1997" });
  });

  it("takes blanks, and page counts that can't be right, from Google", async () => {
    edition = { number_of_pages: 0 };

    expect(await lookupPrinting(ISBN)).toMatchObject({ publisher: "Bantam", pageCount: 864, publicationDate: "1997-08-04" });
  });

  it("uses Google alone when Open Library is down, and fails when neither helps", async () => {
    openLibraryStatus = 503;
    expect(await lookupPrinting(ISBN)).toMatchObject({ publisher: "Bantam" });

    volume = null;
    await expect(lookupPrinting(ISBN)).rejects.toThrow("503");
  });

  it("is null for an ISBN neither has", async () => {
    edition = null;
    volume = null;

    expect(await lookupPrinting(ISBN)).toBeNull();
  });
});

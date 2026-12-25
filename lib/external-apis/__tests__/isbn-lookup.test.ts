import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lookupIsbn } from "@/lib/external-apis/openlibrary";

const ISBN = "9780345275608";
const openLibraryBook = { key: "/books/OL1M", title: "Monster Blood", authors: [{ name: "R. L. Stine" }] };
const googleBook = {
  title: "Another spelling",
  authors: ["Someone else"],
  publishedDate: "2025-03-04",
  description: "Green slime.",
  categories: ["Comics & Graphic Novels"],
  industryIdentifiers: [{ identifier: "0345275608" }],
};

let books: object;
let volumes: object[];
let asked: string[];

beforeEach(() => {
  books = { [`ISBN:${ISBN}`]: openLibraryBook };
  volumes = [googleBook];
  asked = [];
  vi.stubEnv("GOOGLE_BOOKS_API_KEY", "google-key");
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const { hostname } = new URL(input);
    asked.push(hostname);
    if (hostname === "openlibrary.org") return Response.json(books);
    return Response.json({ items: volumes.map((volumeInfo) => ({ volumeInfo })) });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("lookupIsbn", () => {
  it("fills only what Open Library leaves blank from Google Books", async () => {
    expect(await lookupIsbn(ISBN)).toMatchObject({
      externalId: "OL1M",
      title: "Monster Blood",
      creator: "R. L. Stine",
      releaseDate: "2025-01-01",
      overview: "Green slime.",
      genres: ["Comics & Graphic Novels"],
      coverUrl: null,
    });
  });

  it("ignores a Google result for another ISBN", async () => {
    volumes = [{ ...googleBook, industryIdentifiers: [{ identifier: "9780261103573" }] }, { title: "No ISBN" }];

    expect(await lookupIsbn(ISBN)).toMatchObject({ overview: null, releaseDate: null });
  });

  it("uses Google's book when Open Library has none", async () => {
    books = {};

    expect(await lookupIsbn(ISBN)).toMatchObject({ title: "Another spelling", externalId: `ISBN-${ISBN}` });
  });

  it("doesn't ask Google without a key, since it would refuse", async () => {
    vi.stubEnv("GOOGLE_BOOKS_API_KEY", "");

    await lookupIsbn(ISBN);

    expect(asked).not.toContain("www.googleapis.com");
  });
});

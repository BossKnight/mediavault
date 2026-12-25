import type { Prisma } from "@prisma/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fillMissingDetails, isDueToday } from "@/lib/missing-details";
import { prisma } from "@/lib/prisma";

const ISBN = "9780345275608";
const ADDED = new Date("2026-01-01T22:00:00Z");

let verseDbStatus: number;
let asked: string[];

const answers: Record<string, () => Response> = {
  "openlibrary.org": () =>
    Response.json({ [`ISBN:${ISBN}`]: { key: "/books/OL1M", title: "From Open Library", publish_date: "2025" } }),
  "www.googleapis.com": () =>
    Response.json({
      items: [{ volumeInfo: { title: "x", description: "Green slime.", industryIdentifiers: [{ identifier: ISBN }] } }],
    }),
  "versedb.com": () =>
    Response.json(
      { data: { id: 9, issue_number: "2", cover_url: "https://media.versedb.com/cover.webp", series: { name: "x" } } },
      { status: verseDbStatus },
    ),
};

async function addTitle(fields: Partial<Prisma.MediaItemCreateInput>, barcode: string | null = null) {
  const user = await prisma.user.upsert({
    where: { email: "collector@example.com" },
    update: {},
    create: { email: "collector@example.com", passwordHash: "unused" },
  });
  const item = await prisma.mediaItem.create({
    data: {
      source: "OPENLIBRARY",
      mediaType: "COMIC",
      externalId: "OL1M",
      title: "Monster Blood",
      createdAt: ADDED,
      updatedAt: ADDED,
      ...fields,
      progress: { create: { userId: user.id, copies: { create: { barcode } } } },
    },
  });
  return item.id;
}
const stored = (id: string) => prisma.mediaItem.findUnique({ where: { id } });

beforeEach(() => {
  verseDbStatus = 200;
  asked = [];
  vi.stubEnv("GOOGLE_BOOKS_API_KEY", "google-key");
  vi.stubEnv("VERSEDB_API_KEY", "versedb-key");
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const { hostname } = new URL(input);
    asked.push(hostname);
    return answers[hostname]!();
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("fillMissingDetails", () => {
  it("fills a comic's blanks from each source that knows its ISBN, and changes nothing else", async () => {
    const id = await addTitle({ isbn: ISBN, creator: "R. L. Stine", genres: ["Horror"] });

    const summary = await fillMissingDetails(ADDED);

    expect(summary).toEqual({ checked: 1, updated: 1 });
    expect(await stored(id)).toMatchObject({
      title: "Monster Blood",
      creator: "R. L. Stine",
      genres: ["Horror"],
      overview: "Green slime.",
      coverUrl: "https://media.versedb.com/cover.webp",
      releaseDate: new Date("2025-01-01"),
      updatedAt: ADDED,
    });
  });

  it("uses the ISBN scanned on a copy when the title has none", async () => {
    const id = await addTitle({ mediaType: "BOOK", externalId: "OL1W" }, ISBN);

    await fillMissingDetails(ADDED);

    expect(await stored(id)).toMatchObject({ overview: "Green slime." });
  });

  it("leaves complete titles, and those not due, alone", async () => {
    const complete = { releaseDate: ADDED, coverUrl: "x", overview: "x", genres: ["x"], creator: "x" };
    await addTitle({ isbn: ISBN, ...complete });

    expect(await fillMissingDetails(ADDED)).toEqual({ checked: 0, updated: 0 });

    await prisma.mediaItem.updateMany({ data: { overview: null } });

    expect(await fillMissingDetails(new Date("2026-01-10"))).toEqual({ checked: 0, updated: 0 });
    expect(asked).toEqual([]);
  });

  it("stops when VerseDB's hourly limit is used up", async () => {
    verseDbStatus = 429;
    await addTitle({ isbn: ISBN });

    await expect(fillMissingDetails(ADDED)).rejects.toThrow("limit");
  });
});

describe("isDueToday", () => {
  it.each([
    ["2026-01-01T23:00:00Z", true],
    ["2026-01-03T00:10:00Z", true],
    ["2026-01-04T13:00:00Z", false],
    ["2026-01-31T13:59:00Z", true],
    ["2026-02-01T13:00:00Z", false],
    ["2026-03-02T13:00:00Z", true],
  ])("on %s is %s for a title added on January 1", (now, isDue) => {
    expect(isDueToday(ADDED, new Date(now))).toBe(isDue);
  });
});

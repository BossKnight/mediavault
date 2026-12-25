import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUserId } = vi.hoisted(() => ({ getCurrentUserId: vi.fn() }));
vi.mock("@/lib/session", () => ({ getCurrentUserId }));

import { DELETE } from "@/app/api/scans/[id]/route";
import { POST as lookUp } from "@/app/api/scans/[id]/lookup/route";
import { POST as save } from "@/app/api/scans/route";
import { prisma } from "@/lib/prisma";
import type { Scan } from "@/types/scan";

const DISC = "043396530218";
const fetchMock = vi.fn<typeof fetch>();
let userId: string;

const saveCode = (body: object) =>
  save(new Request("http://test/api/scans", { method: "POST", body: JSON.stringify({ format: null, ...body }) }));
const byId = (id: string) => ({ params: Promise.resolve({ id }) });
const lookUpId = (id: string) => lookUp(new Request("http://test", { method: "POST" }), byId(id));

async function savedDisc(): Promise<Scan> {
  const response = await saveCode({ code: DISC, mediaType: "MOVIE" });
  return ((await response.json()) as { scan: Scan }).scan;
}

/** Answers UPCitemdb with `product`, and TMDB with one film or a failure. */
function answerWith(product: () => Response, tmdbStatus = 200) {
  const film = { id: 348, title: "Alien", release_date: "1979-05-25", overview: "In space", genre_ids: [] };
  fetchMock.mockImplementation(async (input) =>
    String(input).includes("upcitemdb") ? product() : Response.json({ results: [film] }, { status: tmdbStatus }),
  );
}
const lookupsSent = () => fetchMock.mock.calls.filter(([input]) => String(input).includes("upcitemdb")).length;
const alienDisc = () => Response.json({ items: [{ title: "Alien [Blu-ray]" }] });

beforeEach(async () => {
  const user = await prisma.user.create({ data: { email: "collector@example.com", passwordHash: "unused" } });
  userId = user.id;
  getCurrentUserId.mockResolvedValue(userId);
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("TMDB_API_KEY", "tmdb-key");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("saving a scan", () => {
  it("saves it without looking anything up", async () => {
    const response = await saveCode({ code: DISC, mediaType: "GAME", format: "PlayStation 2" });

    expect(response.status).toBe(201);
    expect(await prisma.scannedBarcode.findFirst()).toMatchObject({ code: DISC, format: "PS2", results: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps one of a barcode scanned twice, however the scanner spells it", async () => {
    await saveCode({ code: DISC, mediaType: "MOVIE" });

    const again = await saveCode({ code: `0${DISC}`, mediaType: "MOVIE" });

    expect(await again.json()).toMatchObject({ isNew: false });
    expect(await prisma.scannedBarcode.count()).toBe(1);
  });

  it.each([
    ["a misread digit", { code: "043396530219", mediaType: "MOVIE" }],
    ["a shop barcode on a book", { code: DISC, mediaType: "BOOK" }],
    ["a book among movies", { code: "9780261103573", mediaType: "MOVIE" }],
    ["an unknown type", { code: DISC, mediaType: "VINYL" }],
  ])("refuses %s", async (_name, body) => {
    const response = await saveCode(body);

    expect(response.status).toBe(400);
    expect(await prisma.scannedBarcode.count()).toBe(0);
  });

  it("needs a signed-in user for every action", async () => {
    const { id } = await savedDisc();
    getCurrentUserId.mockResolvedValue(null);

    const responses = [
      await saveCode({ code: DISC, mediaType: "MOVIE" }),
      await lookUpId(id),
      await DELETE(new Request("http://test"), byId(id)),
    ];

    expect(responses.map(({ status }) => status)).toEqual([401, 401, 401]);
    expect(await prisma.scannedBarcode.count()).toBe(1);
  });
});

describe("scanning a barcode that's on a copy in the vault", () => {
  async function addFilm(title: string, copy: object, entry: object = {}) {
    await prisma.userMediaProgress.create({
      data: {
        user: { connect: { id: userId } },
        mediaItem: { create: { source: "TMDB", mediaType: "MOVIE", externalId: title, title } },
        copies: { create: copy },
        ...entry,
      },
    });
  }

  it("names every film in the box set, and saves and looks up nothing", async () => {
    await addFilm("Alien", { format: "DVD", barcode: DISC });
    await addFilm("Aliens", { format: "DVD", edition: "Quadrilogy", barcode: DISC });

    const response = await saveCode({ code: `0${DISC}`, mediaType: "MOVIE" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ownedCopies: ["Alien (DVD)", "Aliens (DVD · Quadrilogy)"] });
    expect(await prisma.scannedBarcode.count()).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("ignores wishlist titles and other people's copies", async () => {
    await addFilm("Alien", { barcode: DISC }, { ownership: "WISHLIST" });
    const other = await prisma.user.create({ data: { email: "other@example.com", passwordHash: "unused" } });
    await addFilm("Aliens", { barcode: DISC }, { user: { connect: { id: other.id } } });

    const response = await saveCode({ code: DISC, mediaType: "MOVIE" });

    expect(response.status).toBe(201);
  });

  it("says which titles found for a scan are in the vault", async () => {
    await addFilm("348", { format: "DVD" });
    answerWith(alienDisc);
    const { id } = await savedDisc();

    const { scan } = (await (await lookUpId(id)).json()) as { scan: Scan };

    expect(scan.owned).toMatchObject([{ source: "TMDB", externalId: "348", copies: ["DVD"] }]);
  });
});

describe("looking up a scan", () => {
  it("keeps the titles it could be", async () => {
    answerWith(alienDisc);
    const { id } = await savedDisc();

    const response = await lookUpId(id);

    expect(response.status).toBe(200);
    expect(await prisma.scannedBarcode.findFirst()).toMatchObject({
      productName: "Alien [Blu-ray]",
      results: [{ title: "Alien", externalId: "348" }],
    });
  });

  it("doesn't spend a second barcode lookup when only the title search failed", async () => {
    answerWith(alienDisc, 503);
    const { id } = await savedDisc();
    expect((await lookUpId(id)).status).toBe(502);

    answerWith(alienDisc);
    const retried = await lookUpId(id);

    expect(retried.status).toBe(200);
    expect(lookupsSent()).toBe(1);
  });

  it("leaves the scan waiting when today's lookups are used up", async () => {
    answerWith(() => new Response(null, { status: 429, headers: { "X-RateLimit-Remaining": "0" } }));
    const { id } = await savedDisc();

    const response = await lookUpId(id);

    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({ retryAfterSeconds: 86400 });
    expect(await prisma.scannedBarcode.findFirst()).toMatchObject({ results: null });
  });

  it("settles a barcode nobody knows", async () => {
    answerWith(() => new Response(null, { status: 404 }));
    const { id } = await savedDisc();

    await lookUpId(id);

    expect(await prisma.scannedBarcode.findFirst()).toMatchObject({ results: [] });
  });

  it("keeps to six barcode lookups a minute", async () => {
    answerWith(alienDisc);
    await prisma.rateLimit.create({ data: { key: "scan:product", count: 6, windowStart: new Date() } });
    const { id } = await savedDisc();

    const response = await lookUpId(id);

    expect(response.status).toBe(429);
    expect(lookupsSent()).toBe(0);
  });
});

describe("older books", () => {
  it("saves an older paperback's barcode, then finds the book its ISBN names", async () => {
    fetchMock.mockImplementation(async (input) => {
      const key = new URL(String(input)).searchParams.get("bibkeys") ?? "";
      return Response.json(key === "ISBN:9780553286281" ? { [key]: { key: "/books/OL1M", title: "Nemesis" } } : {});
    });

    const saved = await saveCode({ code: "007678300595228628", mediaType: "BOOK" });
    const { scan } = (await saved.json()) as { scan: Scan };
    const response = await lookUpId(scan.id);

    expect(scan.code).toBe("07678300595228628");
    expect((await response.json()).scan.results).toMatchObject([{ title: "Nemesis", mediaType: "BOOK" }]);
  });

  it("says what to do with a barcode that can't name the book", async () => {
    const response = await saveCode({ code: "076783005952", mediaType: "BOOK" });

    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/5 small digits.*copyright page/);
  });

  it("knows a book it has by either form of its ISBN", async () => {
    const mediaItem = { create: { source: "OPENLIBRARY" as const, externalId: "OL1M", mediaType: "BOOK" as const, title: "Troopers" } };
    await prisma.userMediaProgress.create({
      data: { user: { connect: { id: userId } }, mediaItem, copies: { create: { barcode: "9780425015605" } } },
    });

    const response = await saveCode({ code: "425-01560-2", mediaType: "BOOK" });

    expect(await response.json()).toMatchObject({ ownedCopies: [expect.stringContaining("Troopers")] });
  });
});

describe("someone else's scan", () => {
  it("can't be looked up or removed", async () => {
    const { id } = await savedDisc();
    getCurrentUserId.mockResolvedValue("someone-else");

    const looked = await lookUpId(id);
    await DELETE(new Request("http://test"), byId(id));

    expect(looked.status).toBe(404);
    expect(await prisma.scannedBarcode.count()).toBe(1);
  });
});

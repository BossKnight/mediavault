import type { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUserId } = vi.hoisted(() => ({ getCurrentUserId: vi.fn() }));
vi.mock("@/lib/session", () => ({ getCurrentUserId }));

import { POST } from "@/app/api/catalog/[id]/copies/route";
import { PUT } from "@/app/api/catalog/[id]/route";
import { prisma } from "@/lib/prisma";
import type { CatalogEntry, MediaType } from "@/types/media";

type NewCopy = Prisma.CopyCreateWithoutProgressInput;

const createUser = (email: string) => prisma.user.create({ data: { email, passwordHash: "unused" } });

async function addEntry(
  mediaType: MediaType,
  copies: NewCopy[],
  fields: Omit<Prisma.UserMediaProgressCreateInput, "user" | "mediaItem"> = {},
) {
  const entry = await prisma.userMediaProgress.create({
    data: {
      ...fields,
      user: { connect: { email: "collector@example.com" } },
      mediaItem: { create: { source: "TMDB", externalId: mediaType, mediaType, title: "Example" } },
      copies: { create: copies },
    },
  });
  return entry.id;
}

const send = (handler: typeof POST, method: string, id: string, body: unknown) =>
  handler(new Request("http://test", { method, body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
const add = (id: string, body: unknown) => send(POST, "POST", id, body);
const edit = (id: string, body: unknown) => send(PUT, "PUT", id, body);

const storedCopies = (progressId: string) => prisma.copy.findMany({ where: { progressId } });
const storedFormats = async (id: string) => (await storedCopies(id)).map(({ format }) => format).sort();

beforeEach(async () => {
  getCurrentUserId.mockResolvedValue((await createUser("collector@example.com")).id);
});

describe("adding copies", () => {
  it("keeps the ones already stored", async () => {
    const id = await addEntry("MOVIE", [{ format: "Blu-Ray", edition: "Collector's Edition" }]);

    const response = await add(id, { copies: [{ format: "4K UHD", edition: "Anniversary Edition" }] });

    expect(response.status).toBe(201);
    const { entry } = (await response.json()) as { entry: CatalogEntry };
    expect(entry.copies.map(({ edition }) => edition)).toEqual(["Collector's Edition", "Anniversary Edition"]);
  });

  it("stores a repeated request once, even when both arrive together", async () => {
    const id = await addEntry("MOVIE", [{ format: "Blu-Ray" }]);
    const request = { copies: [{ format: "4K UHD" }], requestId: crypto.randomUUID() };

    const responses = await Promise.all([add(id, request), add(id, request)]);

    expect(responses.map(({ status }) => status)).toEqual([201, 201]);
    expect(await storedFormats(id)).toEqual(["4K UHD", "Blu-Ray"]);
  });

  it("stores a second identical copy when it's a new request", async () => {
    const id = await addEntry("MOVIE", [{ format: "DVD" }]);

    for (const requestId of [crypto.randomUUID(), crypto.randomUUID()]) await add(id, { copies: [{ format: "DVD" }], requestId });

    expect(await storedFormats(id)).toEqual(["DVD", "DVD", "DVD"]);
  });

  it("refuses a request id that isn't one", async () => {
    const id = await addEntry("MOVIE", []);

    expect((await add(id, { copies: [{ format: "DVD" }], requestId: "1" })).status).toBe(400);
  });

  it("saves a scan's barcode on the copy it matches instead of adding a second", async () => {
    const id = await addEntry("MOVIE", [{ format: "Blu-Ray", edition: "Collector's Edition" }]);

    await add(id, { copies: [{ format: "Blu-Ray", barcode: "043396530218" }], matchScans: true });

    expect(await storedCopies(id)).toMatchObject([{ edition: "Collector's Edition", barcode: "043396530218" }]);
  });

  it("saves an older entry's formats as copies first, so they aren't hidden", async () => {
    const id = await addEntry("MOVIE", [], { platforms: ["Blu-Ray"] });

    await add(id, { copies: [{ format: "4K UHD" }] });

    expect(await storedFormats(id)).toEqual(["4K UHD", "Blu-Ray"]);
    expect(await prisma.userMediaProgress.findUnique({ where: { id } })).toMatchObject({ platforms: [] });
  });

  it("joins manga volumes to the copy that's already there", async () => {
    const id = await addEntry("MANGA", [{ format: "Paperback", volumes: [1, 2] }]);

    await add(id, { copies: [{ volumes: [3] }] });

    expect(await storedCopies(id)).toMatchObject([{ format: "Paperback", volumes: [1, 2, 3] }]);
  });
});

describe("refusing copies", () => {
  it.each([
    ["no copies", { copies: [] }],
    ["a blank copy", { copies: [{ format: "", edition: " " }] }],
    ["an impossible volume", { copies: [{ volumes: [-1] }] }],
    ["a body that isn't valid", null],
  ])("refuses %s", async (_name, body) => {
    const id = await addEntry("MANGA", [{ volumes: [1] }]);

    expect((await add(id, body)).status).toBe(400);
    expect(await storedCopies(id)).toHaveLength(1);
  });

  it("stops at the most copies an entry can hold", async () => {
    const id = await addEntry("MOVIE", Array.from({ length: 20 }, () => ({ format: "DVD" })));

    expect((await add(id, { copies: [{ format: "DVD" }] })).status).toBe(400);
    expect(await storedCopies(id)).toHaveLength(20);
  });

  it("refuses a wishlist entry", async () => {
    const id = await addEntry("MOVIE", [], { ownership: "WISHLIST" });

    const response = await add(id, { copies: [{ format: "DVD" }] });

    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/wishlist/);
  });

  it("refuses signed-out users and other users' entries", async () => {
    const id = await addEntry("MOVIE", [{ format: "DVD" }]);

    getCurrentUserId.mockResolvedValue((await createUser("other@example.com")).id);
    expect((await add(id, { copies: [{ format: "VHS" }] })).status).toBe(404);
    getCurrentUserId.mockResolvedValue(null);
    expect((await add(id, { copies: [{ format: "VHS" }] })).status).toBe(401);

    expect(await storedFormats(id)).toEqual(["DVD"]);
  });
});

describe("saves that overlap", () => {
  it("keeps every manga volume", async () => {
    const id = await addEntry("MANGA", [{ format: "Paperback", volumes: [1] }]);

    await Promise.all([2, 3, 4].map((volume) => add(id, { copies: [{ volumes: [volume] }] })));

    expect(await storedCopies(id)).toMatchObject([{ volumes: [1, 2, 3, 4] }]);
  });

  it("keeps every scanned disc", async () => {
    const id = await addEntry("MOVIE", [{ format: "VHS" }]);
    const discs = [
      { format: "DVD", barcode: "043396530218" },
      { format: "Blu-Ray", barcode: "085391163428" },
    ];

    await Promise.all(discs.map((disc) => add(id, { copies: [disc], matchScans: true })));

    expect(await storedFormats(id)).toEqual(["Blu-Ray", "DVD", "VHS"]);
  });

  it("doesn't double the copies when the same edit is sent twice", async () => {
    const id = await addEntry("MOVIE", [{ format: "VHS" }]);
    const body = { copies: [{ format: "DVD" }, { format: "Blu-Ray" }] };

    await Promise.all([edit(id, body), edit(id, body), edit(id, body)]);

    expect(await storedFormats(id)).toEqual(["Blu-Ray", "DVD"]);
  });
});

describe("editing copies that changed since the edit began", () => {
  it("refuses to erase a copy added on another device", async () => {
    const id = await addEntry("MOVIE", [{ format: "DVD" }]);
    const startingCopyIds = (await storedCopies(id)).map((copy) => copy.id);
    await add(id, { copies: [{ format: "4K UHD", edition: "Steelbook" }] });

    const response = await edit(id, { copies: [{ format: "DVD", edition: "Widescreen" }], startingCopyIds, rating: 5 });

    expect(response.status).toBe(409);
    expect((await response.json()).error).toMatch(/another device/);
    expect(await storedFormats(id)).toEqual(["4K UHD", "DVD"]);
    expect(await prisma.userMediaProgress.findUnique({ where: { id } })).toMatchObject({ rating: null });
  });

  it("refuses when a scan changed a copy without adding one", async () => {
    const id = await addEntry("MOVIE", [{ format: "DVD" }]);
    const startingCopyIds = (await storedCopies(id)).map((copy) => copy.id);
    await add(id, { copies: [{ format: "DVD", barcode: "043396530218" }], matchScans: true });

    expect((await edit(id, { copies: [{ format: "DVD" }], startingCopyIds })).status).toBe(409);
    expect(await storedCopies(id)).toMatchObject([{ barcode: "043396530218" }]);
  });

  it("keeps the first of two edits sent at once", async () => {
    const id = await addEntry("MOVIE", [{ format: "DVD" }]);
    const startingCopyIds = (await storedCopies(id)).map((copy) => copy.id);

    const responses = await Promise.all(
      ["Blu-Ray", "VHS"].map((format) => edit(id, { copies: [{ format }], startingCopyIds })),
    );

    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(await storedCopies(id)).toHaveLength(1);
  });

  it("saves when the copies are still the same, or the entry had none stored", async () => {
    const id = await addEntry("MOVIE", [], { platforms: ["DVD"] });
    expect((await edit(id, { copies: [{ format: "DVD" }], startingCopyIds: [] })).status).toBe(200);
    const startingCopyIds = (await storedCopies(id)).map((copy) => copy.id);

    expect((await edit(id, { copies: [{ format: "Blu-Ray" }], startingCopyIds })).status).toBe(200);
    expect(await storedFormats(id)).toEqual(["Blu-Ray"]);
  });

  it("still saves other changes when copies aren't part of the edit", async () => {
    const id = await addEntry("MOVIE", [{ format: "DVD" }]);
    await add(id, { copies: [{ format: "VHS" }] });

    expect((await edit(id, { rating: 4, startingCopyIds: [] })).status).toBe(200);
    expect(await storedFormats(id)).toEqual(["DVD", "VHS"]);
  });
});

describe("a copy's own details", () => {
  const details: [MediaType, NewCopy][] = [
    ["TV", { format: "DVD", edition: "Box set", seasons: [1, 2] }],
    ["GAME", { format: "PS2", completeness: "CIB", hasBox: true, hasManual: true, region: "Japan" }],
    ["BOOK", { format: "Paperback", publisher: "Tor", pageCount: 320, publicationDate: "2009-03" }],
    [
      "COMIC",
      { format: "Single issue", variantName: "Cover B", variantCoverUrl: "https://media.versedb.com/b.webp" },
    ],
  ];

  it.each(details)("survive a scan of another %s copy", async (mediaType, copy) => {
    const id = await addEntry(mediaType, [copy]);

    // A scan rewrites every copy, so anything the app forgets to read back is lost.
    const response = await add(id, { copies: [{ format: "Another format", edition: "New" }], matchScans: true });

    expect(response.status).toBe(201);
    const stored = await storedCopies(id);
    expect(stored).toHaveLength(2);
    expect(stored).toContainEqual(expect.objectContaining(copy));
  });
});

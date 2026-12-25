import { beforeEach, describe, expect, it, vi } from "vitest";
import { PHONE_JPEG } from "@/lib/__tests__/jpeg-bytes";

const { getCurrentUserId, blob } = vi.hoisted(() => ({
  getCurrentUserId: vi.fn(),
  blob: { put: vi.fn(), get: vi.fn(), del: vi.fn() },
}));
vi.mock("@/lib/session", () => ({ getCurrentUserId }));
vi.mock("@vercel/blob", () => blob);

import { DELETE, PUT } from "@/app/api/catalog/[id]/route";
import { POST } from "@/app/api/catalog/[id]/images/route";
import { GET } from "@/app/api/images/[id]/route";
import { prisma } from "@/lib/prisma";

const withId = (id: string) => ({ params: Promise.resolve({ id }) });
const entryUrl = "http://localhost/api/catalog/entry";
const upload = (body: Uint8Array = PHONE_JPEG) =>
  POST(new Request(`${entryUrl}/images`, { method: "POST", body: new Uint8Array(body) }), withId(entryId));
const save = (changes: object) =>
  PUT(new Request(entryUrl, { method: "PUT", body: JSON.stringify(changes) }), withId(entryId));
const openPhoto = (id: string, headers = {}) =>
  GET(new Request(`http://localhost/api/images/${id}`, { headers }), withId(id));
const addPhoto = (pathname: string, sizeBytes = 100) =>
  prisma.entryImage.create({ data: { progressId: entryId, pathname, sizeBytes } });

let entryId: string;

beforeEach(async () => {
  vi.stubEnv("BLOB_STORE_ID", "store_test");
  blob.put.mockReset().mockImplementation(async () => ({ pathname: `photos/${crypto.randomUUID()}.jpg` }));
  blob.get.mockReset().mockImplementation(async () => ({ stream: new Response("picture").body }));
  blob.del.mockReset().mockResolvedValue(undefined);
  const entry = await prisma.userMediaProgress.create({
    data: {
      user: { create: { email: "collector@example.com", passwordHash: "unused" } },
      mediaItem: { create: { source: "TMDB", mediaType: "MOVIE", externalId: "1", title: "Alien" } },
    },
  });
  entryId = entry.id;
  getCurrentUserId.mockReset().mockResolvedValue(entry.userId);
});

describe("POST /api/catalog/[id]/images", () => {
  it("stores the photo privately, without its location", async () => {
    const response = await upload();

    const { photo } = await response.json();
    expect(response.status).toBe(201);
    expect(photo.url).toBe(`/api/images/${photo.id}`);
    const [, stored, options] = blob.put.mock.calls[0]!;
    expect(options).toMatchObject({ access: "private", addRandomSuffix: true });
    expect(stored.toString("latin1")).not.toMatch(/Exif|GPS/);
    expect(await prisma.entryImage.findUnique({ where: { id: photo.id } })).toMatchObject({
      progressId: entryId,
      sizeBytes: stored.length,
    });
  });

  it("refuses files that aren't JPEGs or are too large", async () => {
    expect((await upload(Buffer.from("<svg></svg>"))).status).toBe(400);
    expect((await upload(Buffer.alloc(3_000_001))).status).toBe(413);
    expect(blob.put).not.toHaveBeenCalled();
  });

  it("refuses signed-out users and other users' entries", async () => {
    getCurrentUserId.mockResolvedValue(null);
    expect((await upload()).status).toBe(401);

    getCurrentUserId.mockResolvedValue("someone-else");
    expect((await upload()).status).toBe(404);
    expect(blob.put).not.toHaveBeenCalled();
  });

  it("stops at ten photos an item", async () => {
    for (let index = 0; index < 10; index++) await addPhoto(`photo-${index}`);

    expect((await upload()).status).toBe(400);
  });

  it("stops before the free plan's storage and upload limits", async () => {
    const large = await addPhoto("large", 899_999_990);
    expect((await upload()).status).toBe(507);

    await prisma.entryImage.delete({ where: { id: large.id } });
    await prisma.rateLimit.create({ data: { key: "photo-upload", count: 900, windowStart: new Date() } });
    expect((await upload()).status).toBe(429);
    expect(blob.put).not.toHaveBeenCalled();
  });

  it("says so when storage isn't set up or can't be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    blob.put.mockRejectedValue(new Error("offline"));
    expect((await upload()).status).toBe(502);

    vi.stubEnv("BLOB_STORE_ID", "");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    expect((await upload()).status).toBe(503);
    expect(await prisma.entryImage.count()).toBe(0);
  });
});

describe("GET /api/images/[id]", () => {
  it("serves the photo to its owner, for their browser only", async () => {
    const { id } = await addPhoto("mine");

    const response = await openPhoto(id);

    expect(await response.text()).toBe("picture");
    expect(blob.get).toHaveBeenCalledWith("mine", { access: "private" });
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("cache-control")).toContain("private");
    expect(response.headers.get("vary")).toBe("Cookie");
  });

  it("doesn't download a photo the browser already has", async () => {
    const { id } = await addPhoto("mine");

    expect((await openPhoto(id, { "If-None-Match": `"${id}"` })).status).toBe(304);
    expect(blob.get).not.toHaveBeenCalled();
  });

  it("refuses everyone else, even with a matching copy", async () => {
    const { id } = await addPhoto("mine");

    getCurrentUserId.mockResolvedValue("someone-else");
    expect((await openPhoto(id, { "If-None-Match": `"${id}"` })).status).toBe(404);
    getCurrentUserId.mockResolvedValue(null);
    expect((await openPhoto(id)).status).toBe(401);
    expect(blob.get).not.toHaveBeenCalled();
  });

  it("reports a missing file and a storage failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { id } = await addPhoto("mine");

    blob.get.mockResolvedValue(null);
    expect((await openPhoto(id)).status).toBe(404);
    blob.get.mockRejectedValue(new Error("offline"));
    expect((await openPhoto(id)).status).toBe(502);
  });
});

describe("photos on a saved entry", () => {
  it("uses one of the entry's photos as its cover", async () => {
    const { id } = await addPhoto("mine");

    const { entry } = await (await save({ coverUrlOverride: `/api/images/${id}` })).json();

    expect(entry).toMatchObject({
      coverUrlOverride: `/api/images/${id}`,
      images: [{ id, url: `/api/images/${id}` }],
    });
  });

  it("ignores a cover photo the entry doesn't have", async () => {
    const { entry } = await (await save({ coverUrlOverride: "/api/images/another" })).json();

    expect(entry.coverUrlOverride).toBeNull();
  });

  it("deletes removed photos and brings the original cover back", async () => {
    const [cover, kept] = [await addPhoto("cover"), await addPhoto("kept")];
    await save({ coverUrlOverride: `/api/images/${cover.id}` });

    const { entry } = await (await save({ removedImageIds: [cover.id, "another"] })).json();

    expect(entry.coverUrlOverride).toBeNull();
    expect(entry.images.map((image: { id: string }) => image.id)).toEqual([kept.id]);
    expect(blob.del).toHaveBeenCalledExactlyOnceWith(["cover"]);
  });

  it("deletes the files when the entry is removed", async () => {
    await addPhoto("mine");

    const response = await DELETE(new Request(entryUrl), withId(entryId));

    expect(response.status).toBe(200);
    expect(blob.del).toHaveBeenCalledWith(["mine"]);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUserId } = vi.hoisted(() => ({ getCurrentUserId: vi.fn() }));
vi.mock("@/lib/session", () => ({ getCurrentUserId }));

import { DELETE } from "@/app/api/catalog/[id]/route";
import { POST } from "@/app/api/catalog/route";
import { prisma } from "@/lib/prisma";

const item = {
  source: "MANUAL",
  externalId: "7d9f1c52-3f0b-4b61-9b0e-6a3f0f6f9a11",
  mediaType: "GAME",
  title: "  Super Game Boy ",
  releaseDate: "1994-01-01",
  copies: [{ format: "snes", edition: "Accessory" }],
};

const add = (fields: object = {}) =>
  POST(new Request("http://localhost/api/catalog", { method: "POST", body: JSON.stringify({ ...item, ...fields }) }));
const signUp = async (email: string) => (await prisma.user.create({ data: { email, passwordHash: "unused" } })).id;

let userId: string;

beforeEach(async () => {
  userId = await signUp("collector@example.com");
  getCurrentUserId.mockReset().mockResolvedValue(userId);
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("No provider should be asked")));
  return () => vi.unstubAllGlobals();
});

describe("adding an item by hand", () => {
  it("stores what was typed, without asking a provider", async () => {
    const response = await add({ overview: "Not typed", coverUrl: "https://example.com/x.png" });

    const { entry } = await response.json();
    expect(response.status).toBe(201);
    expect(entry.mediaItem).toMatchObject({
      source: "MANUAL",
      title: "Super Game Boy",
      releaseDate: "1994-01-01T00:00:00.000Z",
      overview: null,
      coverUrl: null,
    });
    expect(entry.copies).toMatchObject([{ format: "SNES", edition: "Accessory" }]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("works without a year, and for every section", async () => {
    for (const mediaType of ["MOVIE", "TV", "BOOK", "COMIC", "MANGA"]) {
      const response = await add({ mediaType, externalId: crypto.randomUUID(), releaseDate: null, copies: [] });

      expect(response.status).toBe(201);
    }
  });

  it("finds the stored item when the same save is sent again", async () => {
    await add();

    expect((await add()).status).toBe(409);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("never shares an item between users, even with the same id", async () => {
    await add();
    getCurrentUserId.mockResolvedValue(await signUp("friend@example.com"));

    const response = await add({ title: "Mine" });

    expect((await response.json()).entry.mediaItem.title).toBe("Mine");
    expect(await prisma.mediaItem.count()).toBe(2);
  });

  it("asks for a title and a four-digit year", async () => {
    const problems = [
      [{ title: " " }, "Enter a title."],
      [{ title: "x".repeat(201) }, "Use a title of up to 200 characters."],
      [{ releaseDate: "199-01-01" }, "Enter the year as four digits, like 1994."],
    ] as const;

    for (const [fields, error] of problems) {
      const response = await add(fields);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error });
    }
    expect(await prisma.mediaItem.count()).toBe(0);
  });

  it("rejects requests without a session", async () => {
    getCurrentUserId.mockResolvedValue(null);

    expect((await add()).status).toBe(401);
  });
});

describe("removing an entry", () => {
  const remove = (id: string) =>
    DELETE(new Request("http://localhost/api/catalog/entry"), { params: Promise.resolve({ id }) });

  it("deletes an item added by hand along with its entry", async () => {
    const { entry } = await (await add()).json();

    expect((await remove(entry.id)).status).toBe(200);
    expect(await prisma.userMediaProgress.count()).toBe(0);
    expect(await prisma.mediaItem.count()).toBe(0);
  });

  it("keeps a provider's title, which others may have", async () => {
    const entry = await prisma.userMediaProgress.create({
      data: {
        user: { connect: { id: userId } },
        mediaItem: { create: { source: "TMDB", mediaType: "MOVIE", externalId: "1", title: "Alien" } },
      },
    });

    expect((await remove(entry.id)).status).toBe(200);
    expect(await prisma.userMediaProgress.count()).toBe(0);
    expect(await prisma.mediaItem.count()).toBe(1);
  });
});

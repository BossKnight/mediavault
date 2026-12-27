import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUserId } = vi.hoisted(() => ({ getCurrentUserId: vi.fn() }));
vi.mock("@/lib/session", () => ({ getCurrentUserId }));

import { POST } from "@/app/api/catalog/route";
import { prisma } from "@/lib/prisma";

const comic = { source: "VERSEDB", externalId: "1", mediaType: "COMIC", title: "Saga #1", copies: [{ format: "Single issue" }] };
const movie = { source: "TMDB", externalId: "348", mediaType: "MOVIE", title: "Alien", copies: [{ format: "DVD" }] };

const add = (body: object) =>
  POST(new Request("http://localhost/api/catalog", { method: "POST", body: JSON.stringify(body) }));

beforeEach(async () => {
  const user = await prisma.user.create({ data: { email: "collector@example.com", passwordHash: "unused" } });
  getCurrentUserId.mockResolvedValue(user.id);
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("adding one new title several times at once", () => {
  it.each([movie, comic])("stores $title once and says it's already there", async (title) => {
    const responses = await Promise.all(Array.from({ length: 4 }, () => add(title)));

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409, 409, 409]);
    expect(await prisma.mediaItem.count()).toBe(1);
    expect(await prisma.copy.count()).toBe(1);
  });

  it("answers a repeat of the same request with the entry it stored", async () => {
    const requestId = crypto.randomUUID();

    const first = await add({ ...movie, requestId });
    const repeat = await add({ ...movie, requestId });
    const separate = await add({ ...movie, requestId: crypto.randomUUID() });

    expect([first.status, repeat.status, separate.status]).toEqual([201, 200, 409]);
    expect((await repeat.json()).entry.id).toBe((await first.json()).entry.id);
    expect(await prisma.copy.count()).toBe(1);
  });

  it("refuses a release date nobody can read", async () => {
    const response = await add({ ...movie, releaseDate: "someday" });

    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/release date/);
  });
});

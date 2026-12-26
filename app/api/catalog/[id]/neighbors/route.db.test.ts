import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUserId = vi.hoisted(() => vi.fn());
vi.mock("@/lib/session", () => ({ getCurrentUserId }));

import { GET } from "@/app/api/catalog/[id]/neighbors/route";
import { prisma } from "@/lib/prisma";
import type { MediaType, OwnershipStatus } from "@/types/media";

let userId: string;

async function addEntry(
  title: string,
  entry: { titleOverride?: string; ownership?: OwnershipStatus } = {},
  { mediaType = "MOVIE", creator = null }: { mediaType?: MediaType; creator?: string | null } = {},
): Promise<string> {
  const { id } = await prisma.userMediaProgress.create({
    data: {
      ...entry,
      user: { connect: { id: userId } },
      mediaItem: { create: { source: "TMDB", mediaType, externalId: title, title, creator } },
    },
  });
  return id;
}

const load = (id: string, sortTitle: string) =>
  GET(new Request(`http://localhost/api/catalog/${id}/neighbors?${new URLSearchParams({ sortTitle })}`), {
    params: Promise.resolve({ id }),
  });

const neighborsOf = async (id: string, sortTitle: string) => (await load(id, sortTitle)).json();

beforeEach(async () => {
  const user = await prisma.user.create({ data: { email: "collector@example.com", passwordHash: "unused" } });
  userId = user.id;
  getCurrentUserId.mockReset().mockResolvedValue(userId);
});

describe("GET /api/catalog/[id]/neighbors", () => {
  it("names the titles on either side as the user sees them, without saving anything", async () => {
    const id = await addEntry("10 Cloverfield Lane");
    await addEntry("Cloverfield");
    await addEntry("Provider's name", { titleOverride: "Clue" });
    await addEntry("Cloverfield 3", { ownership: "WISHLIST" });

    expect(await neighborsOf(id, "Cloverfield 2")).toEqual({ neighbors: { previous: "Cloverfield", next: "Clue" } });
    expect((await prisma.userMediaProgress.findUniqueOrThrow({ where: { id } })).sortTitle).toBeNull();
  });

  it("has none at either end of the list", async () => {
    const id = await addEntry("Memento");
    await addEntry("Heat");

    expect(await neighborsOf(id, "Aardvark")).toEqual({ neighbors: { previous: null, next: "Heat" } });
    expect(await neighborsOf(id, "Zulu")).toEqual({ neighbors: { previous: "Heat", next: null } });
  });

  it("keeps a book with its author", async () => {
    const byKing = { mediaType: "BOOK", creator: "Stephen King" } as const;
    const id = await addEntry("It", {}, byKing);
    await addEntry("Misery", {}, byKing);
    await addEntry("Horns", {}, { mediaType: "BOOK", creator: "Joe Hill" });

    expect(await neighborsOf(id, "Aardvark")).toEqual({ neighbors: { previous: "Horns", next: "Misery" } });
  });

  it("returns 400 for a blank or overlong sort title", async () => {
    const id = await addEntry("Heat");

    expect((await load(id, "  ")).status).toBe(400);
    expect((await load(id, "x".repeat(1000))).status).toBe(400);
  });

  it("returns 404 for an unknown entry or someone else's", async () => {
    const id = await addEntry("Heat");
    expect((await load("missing", "Heat")).status).toBe(404);

    getCurrentUserId.mockResolvedValue("someone-else");
    expect((await load(id, "Heat")).status).toBe(404);
  });

  it("returns 401 when signed out", async () => {
    getCurrentUserId.mockResolvedValue(null);

    expect((await load("any", "Heat")).status).toBe(401);
  });
});

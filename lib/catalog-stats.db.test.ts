import { beforeEach, describe, expect, it, vi } from "vitest";

// Next's cache only works inside a running app, so this keeps each saved result in a map by its key.
const { saved, counted } = vi.hoisted(() => ({ saved: new Map<string, unknown>(), counted: [] as string[] }));
vi.mock("next/cache", () => ({
  unstable_cache: (load: () => Promise<unknown>, key: string[]) => async () => {
    const id = key.join("|");
    if (!saved.has(id)) {
      counted.push(key[4]!);
      saved.set(id, await load());
    }
    return saved.get(id);
  },
}));

import { loadCatalogStats } from "@/lib/catalog-stats";
import { prisma } from "@/lib/prisma";
import { fetchCatalogStats } from "@/lib/section-stats";
import type { MediaType } from "@/types/media";

let userId: string;

const createUser = async (email: string) => (await prisma.user.create({ data: { email, passwordHash: "unused" } })).id;

async function addEntry(ownerId: string, title: string, mediaType: MediaType = "MOVIE") {
  const comic = mediaType === "COMIC" ? { comic: { create: { seriesName: title } } } : {};
  return prisma.userMediaProgress.create({
    data: {
      user: { connect: { id: ownerId } },
      mediaItem: { create: { source: "TMDB", externalId: `${ownerId}-${title}`, mediaType, title, genres: ["Drama"], ...comic } },
      copies: { create: [{ format: "DVD" }] },
    },
  });
}

/** Which sections were counted again by a visit, after checking its counts are right. */
async function sectionsRecounted(): Promise<string[]> {
  counted.length = 0;
  const stats = await loadCatalogStats(userId, "OWNED");
  expect(stats).toEqual(await fetchCatalogStats(userId, "OWNED"));
  return [...counted].sort();
}

beforeEach(async () => {
  saved.clear();
  vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "version-1");
  userId = await createUser("collector@example.com");
  await addEntry(userId, "Alien");
  await addEntry(userId, "Halo", "GAME");
  await addEntry(userId, "Saga", "COMIC");
  await sectionsRecounted();
});

describe("loadCatalogStats", () => {
  it("counts nothing again while nothing changes", async () => {
    expect(await sectionsRecounted()).toEqual([]);
  });

  it("counts only the section a new title is in", async () => {
    await addEntry(userId, "Heat");

    expect(await sectionsRecounted()).toEqual(["MOVIE"]);
  });

  it("notices a removed title, even a section's last", async () => {
    await prisma.userMediaProgress.deleteMany({ where: { userId, mediaItem: { mediaType: "GAME" } } });

    expect(await sectionsRecounted()).toEqual(["GAME"]);
  });

  it("notices a copy added, changed or removed without touching its entry", async () => {
    const { id: progressId } = await prisma.userMediaProgress.findFirstOrThrow({
      where: { userId, mediaItem: { mediaType: "MOVIE" } },
    });

    const copy = await prisma.copy.create({ data: { progressId, format: "4K UHD" } });
    expect(await sectionsRecounted()).toEqual(["MOVIE"]);
    await prisma.copy.update({ where: { id: copy.id }, data: { format: "Blu-Ray" } });
    expect(await sectionsRecounted()).toEqual(["MOVIE"]);
    // The first copy, since removing the new one would bring back data already counted.
    await prisma.copy.deleteMany({ where: { progressId, id: { not: copy.id } } });
    expect(await sectionsRecounted()).toEqual(["MOVIE"]);
  });

  it("notices a daily job's changes to a title", async () => {
    await prisma.mediaItem.updateMany({ where: { title: "Halo" }, data: { genres: ["Shooter"] } });

    expect(await sectionsRecounted()).toEqual(["GAME"]);
  });

  it("counts comics and manga again together, since they share series names", async () => {
    await prisma.comicDetail.updateMany({ data: { seriesName: "Saga (2012)" } });

    expect(await sectionsRecounted()).toEqual(["COMIC", "MANGA"]);
  });

  it("notices a title moved to the wishlist, in both lists", async () => {
    const before = await loadCatalogStats(userId, "WISHLIST");
    await prisma.userMediaProgress.updateMany({
      where: { userId, mediaItem: { mediaType: "GAME" } },
      data: { ownership: "WISHLIST" },
    });

    expect(await sectionsRecounted()).toEqual(["GAME"]);
    expect(before.byMediaType.GAME).toBe(0);
    expect((await loadCatalogStats(userId, "WISHLIST")).byMediaType.GAME).toBe(1);
  });

  it("never shows one user another's counts", async () => {
    const otherUserId = await createUser("other@example.com");

    expect((await loadCatalogStats(otherUserId, "OWNED")).byMediaType).toMatchObject({ MOVIE: 0, GAME: 0, COMIC: 0 });
  });

  it("counts again after a deploy, and saves nothing without a version", async () => {
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "version-2");
    expect(await sectionsRecounted()).toHaveLength(6);

    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "");
    const savedBefore = saved.size;
    expect((await loadCatalogStats(userId, "OWNED")).byMediaType.MOVIE).toBe(1);
    expect(saved.size).toBe(savedBefore);
  });
});

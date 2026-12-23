import type { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import { CATALOG_PAGE_SIZE, fetchCatalogPage, fetchCatalogStats } from "@/lib/catalog-query";
import { prisma } from "@/lib/prisma";
import type { MediaType } from "@/types/media";

let userId: string;
let otherUserId: string;

async function createUser(email: string) {
  const user = await prisma.user.create({ data: { email, passwordHash: "unused" }, select: { id: true } });
  return user.id;
}

async function addEntry(
  ownerId: string,
  title: string,
  entry: Omit<Prisma.UserMediaProgressCreateInput, "user" | "mediaItem"> = {},
  mediaType: MediaType = "MOVIE",
) {
  await prisma.userMediaProgress.create({
    data: {
      ...entry,
      user: { connect: { id: ownerId } },
      mediaItem: { create: { source: "TMDB", externalId: `${ownerId}-${title}`, mediaType, title } },
    },
  });
}

function titles(page: Awaited<ReturnType<typeof fetchCatalogPage>>) {
  return page.entries.map((entry) => entry.mediaItem.title);
}

beforeEach(async () => {
  userId = await createUser("collector@example.com");
  otherUserId = await createUser("other@example.com");
});

describe("fetchCatalogPage", () => {
  it("returns an empty page for a user with no entries", async () => {
    await addEntry(otherUserId, "Dune");

    const page = await fetchCatalogPage(userId, { ownership: "OWNED" });

    expect(page).toEqual({ entries: [], nextCursor: null });
  });

  it("keeps wishlist entries out of the vault", async () => {
    await addEntry(userId, "Owned");
    await addEntry(userId, "Wanted", { ownership: "WISHLIST" });

    const page = await fetchCatalogPage(userId, { ownership: "OWNED" });

    expect(titles(page)).toEqual(["Owned"]);
  });

  it("finds a renamed title by either name, ignoring case", async () => {
    await addEntry(userId, "Provider Name", { titleOverride: "My Name" });
    await addEntry(userId, "Unrelated");

    const byProviderName = await fetchCatalogPage(userId, { ownership: "OWNED", q: "provider" });
    const byOwnName = await fetchCatalogPage(userId, { ownership: "OWNED", q: "MY NAME" });

    expect(byProviderName.entries).toHaveLength(1);
    expect(byOwnName.entries).toHaveLength(1);
  });

  it("sorts unrated entries after rated ones", async () => {
    await addEntry(userId, "Unrated");
    await addEntry(userId, "Low", { rating: 1 });
    await addEntry(userId, "High", { rating: 5 });

    const page = await fetchCatalogPage(userId, { ownership: "OWNED", sort: "rating" });

    expect(titles(page)).toEqual(["High", "Low", "Unrated"]);
  });

  it("pages through tied entries without repeating or skipping any", async () => {
    const createdAt = new Date("2026-01-01T00:00:00Z");
    const total = CATALOG_PAGE_SIZE + 5;
    for (let index = 0; index < total; index += 1) await addEntry(userId, `Title ${index}`, { createdAt });

    const first = await fetchCatalogPage(userId, { ownership: "OWNED" });
    const second = await fetchCatalogPage(userId, { ownership: "OWNED" }, first.nextCursor!);

    expect(first.entries).toHaveLength(CATALOG_PAGE_SIZE);
    expect(second.nextCursor).toBeNull();
    expect(new Set([...titles(first), ...titles(second)]).size).toBe(total);
  });
});

describe("fetchCatalogStats", () => {
  it("counts only the user's own entries and averages only rated ones", async () => {
    await addEntry(userId, "Film", { status: "COMPLETED", rating: 4 });
    await addEntry(userId, "Novel", { status: "COMPLETED", rating: 1 }, "BOOK");
    await addEntry(userId, "Game", {}, "GAME");
    await addEntry(userId, "Wanted", { ownership: "WISHLIST", rating: 5 });
    await addEntry(otherUserId, "Someone else's", { rating: 5 });

    const stats = await fetchCatalogStats(userId, "OWNED");

    expect(stats).toEqual({
      total: 3,
      byStatus: { PLAN_TO_WATCH: 1, IN_PROGRESS: 0, COMPLETED: 2, ON_HOLD: 0, DROPPED: 0 },
      byMediaType: { MOVIE: 1, TV: 0, GAME: 1, BOOK: 1 },
      averageRating: 2.5,
    });
  });
});

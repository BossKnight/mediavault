import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUserId } = vi.hoisted(() => ({ getCurrentUserId: vi.fn() }));
vi.mock("@/lib/session", () => ({ getCurrentUserId }));

import { GET as list } from "@/app/api/catalog/route";
import { GET as stats } from "@/app/api/catalog/stats/route";
import { CATALOG_PAGE_SIZE } from "@/lib/catalog-query";
import { prisma } from "@/lib/prisma";
import type { CatalogEntry, MediaType, OwnershipStatus } from "@/types/media";

const signUp = async (email: string) => (await prisma.user.create({ data: { email, passwordHash: "unused" } })).id;

const addEntry = (userId: string, title: string, mediaType: MediaType = "MOVIE", ownership: OwnershipStatus = "OWNED") =>
  prisma.userMediaProgress.create({
    data: {
      ownership,
      user: { connect: { id: userId } },
      mediaItem: { create: { source: "TMDB", externalId: `${userId}-${title}`, mediaType, title } },
    },
  });

const listRequest = (query = "") => list(new Request(`http://localhost/api/catalog${query}`));
async function listTitles(query = "") {
  const page = (await (await listRequest(query)).json()) as { entries: CatalogEntry[]; nextCursor: string | null };
  return { titles: page.entries.map(({ mediaItem }) => mediaItem.title), nextCursor: page.nextCursor };
}
const readStats = async (query = "") =>
  (await stats(new Request(`http://localhost/api/catalog/stats${query}`))).json();

beforeEach(async () => {
  const userId = await signUp("collector@example.com");
  getCurrentUserId.mockResolvedValue(userId);
  await addEntry(userId, "Alien");
  await addEntry(userId, "Heat");
  await addEntry(userId, "Saga", "COMIC");
  await addEntry(userId, "Dune", "MOVIE", "WISHLIST");
  await addEntry(await signUp("other@example.com"), "Someone else's");
});

describe("GET /api/catalog", () => {
  it("lists the vault unless the wishlist is asked for", async () => {
    expect((await listTitles("?sort=title")).titles).toEqual(["Alien", "Heat", "Saga"]);
    expect((await listTitles("?ownership=nonsense&sort=title")).titles).toEqual(["Alien", "Heat", "Saga"]);
    expect((await listTitles("?ownership=WISHLIST")).titles).toEqual(["Dune"]);
  });

  it("narrows by section and search, and sorts either way", async () => {
    expect((await listTitles("?mediaType=MOVIE&sort=title&dir=desc")).titles).toEqual(["Heat", "Alien"]);
    expect((await listTitles("?q=%20hea%20")).titles).toEqual(["Heat"]);
  });

  it("goes on from the last page's cursor", async () => {
    const userId = await getCurrentUserId();
    for (let number = 0; number < CATALOG_PAGE_SIZE; number += 1) await addEntry(userId, `Film ${number}`);

    const first = await listTitles("?mediaType=MOVIE&sort=title");
    const second = await listTitles(`?mediaType=MOVIE&sort=title&cursor=${first.nextCursor}`);

    expect(first.titles).toHaveLength(CATALOG_PAGE_SIZE);
    expect(new Set([...first.titles, ...second.titles]).size).toBe(CATALOG_PAGE_SIZE + 2);
    expect(second.nextCursor).toBeNull();
  });

  it("refuses signed-out users", async () => {
    getCurrentUserId.mockResolvedValue(null);

    expect((await listRequest()).status).toBe(401);
  });
});

describe("GET /api/catalog/stats", () => {
  it("counts each list apart, without other people's titles", async () => {
    expect((await readStats()).stats.byMediaType).toMatchObject({ MOVIE: 2, COMIC: 1, GAME: 0 });
    expect((await readStats("?ownership=WISHLIST")).stats.byMediaType).toMatchObject({ MOVIE: 1, COMIC: 0 });
  });

  it("refuses signed-out users", async () => {
    getCurrentUserId.mockResolvedValue(null);

    expect((await stats(new Request("http://localhost/api/catalog/stats"))).status).toBe(401);
  });
});

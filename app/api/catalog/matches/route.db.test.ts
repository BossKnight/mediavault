import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUserId } = vi.hoisted(() => ({ getCurrentUserId: vi.fn() }));
vi.mock("@/lib/session", () => ({ getCurrentUserId }));

import { GET } from "@/app/api/catalog/matches/route";
import { fetchCatalogPage } from "@/lib/catalog-query";
import { prisma } from "@/lib/prisma";
import type { MediaType, OwnershipStatus } from "@/types/media";

const signUp = async (email: string) => (await prisma.user.create({ data: { email, passwordHash: "unused" } })).id;

const addEntry = (
  userId: string,
  title: string,
  mediaType: MediaType,
  { ownership = "OWNED", creator }: { ownership?: OwnershipStatus; creator?: string } = {},
) =>
  prisma.userMediaProgress.create({
    data: {
      ownership,
      user: { connect: { id: userId } },
      mediaItem: { create: { source: "TMDB", externalId: `${userId}-${mediaType}-${title}`, mediaType, title, creator } },
    },
  });

const ask = (query: string) => GET(new Request(`http://localhost/api/catalog/matches${query}`));
const readMatches = async (query: string) => (await (await ask(query)).json()).matches;

let userId: string;
beforeEach(async () => {
  userId = await signUp("collector@example.com");
  getCurrentUserId.mockResolvedValue(userId);
});

describe("GET /api/catalog/matches", () => {
  it("counts each other section, in the order of the tabs, leaving out this one", async () => {
    await addEntry(userId, "Pokémon Yellow", "GAME");
    await addEntry(userId, "Pokémon Red", "GAME");
    await addEntry(userId, "Pokémon", "TV");
    await addEntry(userId, "Pokémon: The First Movie", "MOVIE");
    await addEntry(userId, "Dune", "BOOK");

    expect(await readMatches("?mediaType=MOVIE&q=%20pokemon%20")).toEqual([
      { mediaType: "TV", count: 1 },
      { mediaType: "GAME", count: 2 },
    ]);
  });

  it("promises the number the section then shows, authors included", async () => {
    await addEntry(userId, "Carrie", "BOOK", { creator: "Stephen King" });
    await addEntry(userId, "The King in Yellow", "BOOK", { creator: "Robert W. Chambers" });
    // A search reads authors in Books only, so this one isn't promised.
    await addEntry(userId, "Creepshow", "COMIC", { creator: "Stephen King" });

    const matches = await readMatches("?mediaType=MOVIE&q=king");
    const books = await fetchCatalogPage(userId, { ownership: "OWNED", mediaType: "BOOK", q: "king" });

    expect(matches).toEqual([{ mediaType: "BOOK", count: books.entries.length }]);
    expect(books.entries).toHaveLength(2);
  });

  it("keeps the vault, the wishlist and other people's titles apart", async () => {
    await addEntry(userId, "Halo", "GAME");
    await addEntry(userId, "Halo Wars", "GAME", { ownership: "WISHLIST" });
    await addEntry(userId, "Halo: Contact Harvest", "BOOK", { ownership: "WISHLIST" });
    await addEntry(await signUp("other@example.com"), "Halo 3", "GAME");

    expect(await readMatches("?mediaType=MOVIE&q=halo")).toEqual([{ mediaType: "GAME", count: 1 }]);
    expect(await readMatches("?mediaType=GAME&ownership=WISHLIST&q=halo")).toEqual([{ mediaType: "BOOK", count: 1 }]);
  });

  it.each(["?mediaType=MOVIE", "?mediaType=MOVIE&q=%20", "?q=halo", "?mediaType=PODCAST&q=halo"])(
    "refuses a request without a search or a known section: %s",
    async (query) => {
      expect((await ask(query)).status).toBe(400);
    },
  );

  it("refuses signed-out users", async () => {
    getCurrentUserId.mockResolvedValue(null);

    expect((await ask("?mediaType=MOVIE&q=halo")).status).toBe(401);
  });
});

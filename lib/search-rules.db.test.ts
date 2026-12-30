import type { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import { catalogEntryInclude, toCatalogEntry } from "@/lib/catalog";
import { entryMatchesFilters } from "@/lib/entry-filters";
import { findByName } from "@/lib/find-by-name";
import { prisma } from "@/lib/prisma";

type Title = Pick<Prisma.MediaItemCreateInput, "mediaType" | "title"> & Partial<Prisma.MediaItemCreateInput>;
type Corrections = Omit<Prisma.UserMediaProgressCreateInput, "user" | "mediaItem">;

const EXAMPLES: Record<string, { title: Title; corrections?: Corrections }> = {
  film: {
    title: { mediaType: "MOVIE", title: "Spirited Away", originalTitle: "Sen to Chihiro no Kamikakushi" },
    corrections: { titleOverride: "Miyazaki's Bathhouse", englishTitle: "The Spiriting", originalTitleOverride: "Sen and Haku" },
  },
  show: { title: { mediaType: "TV", title: "Money Heist", originalTitle: "La Casa de Papel" } },
  book: {
    title: {
      mediaType: "BOOK",
      title: "The Barking Ghost: Goosebumps #32",
      creator: "R. L. Stine",
      authors: ["R. L. Stine", "Tim Jacobus"],
    },
  },
  correctedBook: {
    title: { mediaType: "BOOK", title: "Good Omens", creator: "Unknown Writer", authors: ["Unknown Writer"] },
    corrections: { authorsOverride: ["Terry Pratchett", "Neil Gaiman"] },
  },
  game: { title: { mediaType: "GAME", title: "Pokémon Red", creator: "Game Freak" } },
  comic: { title: { mediaType: "COMIC", title: "Spider-Man #1", creator: "Marvel" } },
  manga: { title: { mediaType: "MANGA", title: "Naruto", creator: "Masashi Kishimoto" } },
};

let userId: string;

beforeEach(async () => {
  const user = await prisma.user.create({ data: { email: "collector@example.com", passwordHash: "unused" } });
  userId = user.id;
  for (const [name, { title, corrections }] of Object.entries(EXAMPLES)) {
    await prisma.userMediaProgress.create({
      data: {
        ...corrections,
        id: name,
        user: { connect: { id: userId } },
        mediaItem: { create: { source: "TMDB", externalId: name, ...title } },
      },
    });
  }
});

async function serverFinds(search: string): Promise<string[]> {
  return (await findByName({ userId }, search)).map(({ id }) => id).sort();
}

async function browserFinds(search: string): Promise<string[]> {
  const rows = await prisma.userMediaProgress.findMany({ where: { userId }, include: catalogEntryInclude });
  return rows
    .map(toCatalogEntry)
    .filter((entry) => entryMatchesFilters(entry, { q: search }))
    .map(({ id }) => id)
    .sort();
}

// The server searches the whole list, and the browser repeats its rules to say whether filters hide a title just
// added. When this fails, change lib/find-by-name.ts and lib/entry-filters.ts together.
describe("the server's and the browser's search", () => {
  it.each([
    ["a title the user gave", "bathhouse", ["film"]],
    ["an English title", "spiriting", ["film"]],
    ["a corrected original title", "haku", ["film"]],
    ["the provider's title of a renamed film", "spirited away", ["film"]],
    ["the provider's original title of a corrected film", "kamikakushi", ["film"]],
    ["a show's original title", "casa papel", ["show"]],
    ["a book's whole title, shown without its series", "goosebumps", ["book"]],
    ["an author", "stine", ["book"]],
    ["an author, last name first", "stine,r", ["book"]],
    ["a second author", "tim jacobus", ["book"]],
    ["a second author, last name first", "jacobus,tim", ["book"]],
    ["corrected authors", "pratchett", ["correctedBook"]],
    ["a second corrected author", "gaiman", ["correctedBook"]],
    ["an author the user replaced", "unknown writer", []],
    ["accents left out", "pokemon", ["game"]],
    ["a hyphen left out", "spiderman", ["comic"]],
    ["a game's maker", "game freak", []],
    ["a comic's publisher", "marvel", []],
    ["a manga's author", "kishimoto", []],
    ["several titles at once", "sp", ["comic", "film"]],
    ["nothing", "zelda", []],
  ])("both find %s", async (_, search, expected) => {
    const [server, browser] = await Promise.all([serverFinds(search), browserFinds(search)]);

    expect({ server, browser }).toEqual({ server: expected, browser: expected });
  });
});

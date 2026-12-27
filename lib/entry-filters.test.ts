import { describe, expect, it } from "vitest";
import { entryMatchesFilters } from "@/lib/entry-filters";
import type { CatalogEntry } from "@/types/media";

function entry(title: string, mediaType: CatalogEntry["mediaItem"]["mediaType"] = "MOVIE"): CatalogEntry {
  return {
    id: title,
    ownership: "OWNED",
    platforms: [],
    mediaItem: { title, mediaType },
  } as unknown as CatalogEntry;
}

describe("entryMatchesFilters", () => {
  it("matches with no filters", () => {
    expect(entryMatchesFilters(entry("Alien"), {})).toBe(true);
  });

  it("matches the search against the title, ignoring case and padding", () => {
    expect(entryMatchesFilters(entry("Alien"), { q: "  ALI " })).toBe(true);
    expect(entryMatchesFilters(entry("Alien"), { q: "halo" })).toBe(false);
  });

  it("matches a renamed title by its new and original names", () => {
    const renamed = { ...entry("Alien"), titleOverride: "Alien: Director's Cut" };

    expect(entryMatchesFilters(renamed, { q: "director" })).toBe(true);
    expect(entryMatchesFilters(renamed, { q: "alien" })).toBe(true);
    expect(entryMatchesFilters(renamed, { q: "halo" })).toBe(false);
  });

  it("forgives accents, punctuation and word order, as the list's search does", () => {
    expect(entryMatchesFilters(entry("Pokémon Red", "GAME"), { q: "pokemon" })).toBe(true);
    expect(entryMatchesFilters(entry("Spider-Man"), { q: "spiderman" })).toBe(true);
    expect(entryMatchesFilters(entry("The Lord of the Rings"), { q: "rings lord" })).toBe(true);
  });

  it("matches English and original titles, corrected or not", () => {
    const film = entry("Spirited Away");
    const translated = {
      ...film,
      englishTitle: "The Spiriting Away",
      automaticScreen: { originalTitle: "Sen to Chihiro" },
      mediaItem: { ...film.mediaItem, screen: { originalTitle: "Sen to Chihiro no Kamikakushi" } },
    } as unknown as CatalogEntry;

    for (const q of ["spiriting", "chihiro", "kamikakushi"]) expect(entryMatchesFilters(translated, { q })).toBe(true);
  });

  it("matches a book by its authors and the provider's whole title, but no other type by its creator", () => {
    const book = entry("The Barking Ghost", "BOOK");
    const goosebumps = {
      ...book,
      mediaItem: { ...book.mediaItem, providerTitle: "The Barking Ghost: Goosebumps #32", creator: "R. L. Stine", authors: ["R. L. Stine", "Tim Jacobus"] },
    };
    const game = { ...entry("Halo", "GAME"), mediaItem: { ...entry("Halo", "GAME").mediaItem, creator: "Bungie" } };

    for (const q of ["goosebumps", "stine", "jacobus"]) expect(entryMatchesFilters(goosebumps, { q })).toBe(true);
    expect(entryMatchesFilters(game, { q: "bungie" })).toBe(false);
  });

  it("applies the type filter", () => {
    expect(entryMatchesFilters(entry("Halo", "GAME"), { mediaType: "GAME" })).toBe(true);
    expect(entryMatchesFilters(entry("Halo", "GAME"), { mediaType: "BOOK" })).toBe(false);
  });
});

describe("entryMatchesFilters for books", () => {
  it("matches the user's own kind over the automatic one", () => {
    const book = entry("Mislabeled", "BOOK");
    const corrected = {
      ...book,
      bookKindOverride: "NONFICTION" as const,
      mediaItem: { ...book.mediaItem, bookKind: "FICTION" as const },
    };

    expect(entryMatchesFilters(corrected, { choices: { format: "Non-fiction" } })).toBe(true);
    expect(entryMatchesFilters(corrected, { choices: { format: "Fiction" } })).toBe(false);
    expect(entryMatchesFilters(book, { choices: { format: "Not set" } })).toBe(true);
  });
});

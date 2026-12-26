import { describe, expect, it } from "vitest";
import { readEntryGenres, readShortGenres } from "@/lib/book-genres";

const genresOf = (creator: string | null, ...genres: string[]) => readShortGenres({ title: "A title", creator, genres });

describe("readShortGenres", () => {
  it("reads many spellings as one genre", () => {
    expect(genresOf(null, "Horror tales", "Ghost stories", "Horror--Juvenile fiction")).toEqual(["Horror"]);
    expect(genresOf(null, "American Science fiction", "Red giants")).toEqual(["Science fiction"]);
    expect(genresOf(null, "Superhero", "Sci-Fi", "Action")).toEqual(["Science fiction", "Action & adventure", "Superheroes"]);
    expect(genresOf(null, "BUSINESS & ECONOMICS / Careers / General")).toEqual(["Business & careers"]);
    expect(genresOf(null, "Humor, general", "Young adults")).toEqual(["Humor"]);
  });

  it("leaves out subjects that aren't genres", () => {
    expect(genresOf(null, "Ventriloquism", "Cats", "Fantasy games", "Murder")).toEqual([]);
    expect(genresOf(null)).toEqual([]);
  });

  it("knows some authors' genres when the subjects don't say", () => {
    expect(genresOf("Franz Kafka", "Nouvelles")).toEqual(["Classics"]);
    expect(genresOf("Bram Stoker", "Horror")).toEqual(["Horror", "Classics"]);
    expect(genresOf("Robert Lawrence Stine", "Juvenile Fiction")).toEqual(["Horror"]);
  });

  it("keeps a novelist's memoir out of their genre", () => {
    const memoir = { title: "On Writing", creator: "Stephen King", genres: ["Biography", "Horror fiction"] };

    expect(readShortGenres(memoir, "NONFICTION")).toEqual(["Biography & memoir"]);
  });

  it("recognizes a CompTIA guide by its title", () => {
    expect(readShortGenres({ title: "CompTIA A+ Study Guide", creator: null, genres: [] })).toEqual(["Computers & technology"]);
  });
});

describe("readEntryGenres", () => {
  const mediaItem = { title: "Jaws", creator: null, genres: ["Horror"] };

  it("reads books, comics and manga, and leaves other titles their own genres", () => {
    expect(readEntryGenres({ bookKindOverride: "NONFICTION", mediaItem: { ...mediaItem, mediaType: "BOOK" } })).toEqual([]);
    expect(readEntryGenres({ bookKindOverride: null, mediaItem: { ...mediaItem, mediaType: "COMIC" } })).toEqual(["Horror"]);
    expect(readEntryGenres({ bookKindOverride: null, mediaItem: { ...mediaItem, mediaType: "MOVIE" } })).toBeUndefined();
  });
});

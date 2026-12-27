import { describe, expect, it } from "vitest";
import { matchesName } from "@/lib/name-search";

describe("matchesName", () => {
  it.each([
    ["Spider-Man: Into the Spider-Verse", "spider man"],
    ["Spider-Man: Into the Spider-Verse", "spiderman"],
    ["Spider Man", "Spider-Man"],
    ["Pokémon Red", "pokemon"],
    ["Pokemon Red", "Pokémon"],
    ["WALL·E", "wall-e"],
    ["WALL·E", "walle"],
    ["Alien³", "alien 3"],
    ["Ocean's Eleven", "oceans eleven"],
    ["Ocean’s Eleven", "ocean's eleven"],
    ["The Lord of the Rings: The Two Towers", "two towers lord rings"],
    ["Fast & Furious", "fast and furious"],
    ["The Magus", "the ma"],
    ["Batman", "man"],
    ["$", "$"],
  ])("finds %s by “%s”", (name, search) => {
    expect(matchesName(name, search)).toBe(true);
  });

  it.each([
    ["Spider-Man", "spider woman"],
    ["Alien", "aliens"],
    ["Alien", "$"],
    ["Batman Returns", "man returns bat x"],
  ])("doesn't find %s by “%s”", (name, search) => {
    expect(matchesName(name, search)).toBe(false);
  });
});

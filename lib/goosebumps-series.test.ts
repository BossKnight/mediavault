import { describe, expect, it } from "vitest";
import { automaticBookSeries } from "@/lib/book-series";

const place = (title: string, creator = "Robert Lawrence Stine") => automaticBookSeries({ title, creator })?.order;

describe("Goosebumps books", () => {
  it("go by number: the original series, Give Yourself Goosebumps, then Series 2000", () => {
    const inOrder = [
      "Welcome to Dead House",
      "Goosebumps - Deep Trouble",
      "It Came from Beneath the Sink",
      "Monster Blood IV",
      "Give Yourself Goosebumps - Escape from the Carnival of Horrors",
      "Give Yourself Goosebumps - Please Don't Feed the Vampire!",
      "All-Day Nightmare",
      "Trick or... Trapped!",
      "Give Yourself Goosebumps - A title not on the list",
      "Goosebumps Series 2000 - Cry of the Cat",
      "Goosebumps - Bride of the Living Dummy",
      "Goosebumps Series 2000 - Attack of the Graveyard Ghouls",
      "Ghost in the Mirror",
      "Goosebumps HorrorLand: Revenge of the Living Dummy",
    ];

    const places = inOrder.map((title) => place(title));

    expect(places).not.toContain(undefined);
    expect(places).toEqual(places.toSorted((a, b) => a! - b!));
    expect(new Set(places).size).toBe(inOrder.length);
  });

  it.each([
    ["Monster Blood", 3],
    ["Goosebumps #3: Monster Blood", 3],
    ["Monster Blood (Classic Goosebumps #3)", 3],
    ["Be careful what you wish for", 12],
    ["Attack of the Jack O'Lanterns", 48],
    ["Monster Blood IV", 62],
    ["Attack of the Beastly Baby-Sitter", 62 + 18],
    ["Weekend at Poison Lake", 62 + 50],
    ["Goosebumps 2000: Creature Teacher", 62 + 50 + 3],
    ["Ghost in the Mirror", 62 + 50 + 25],
  ])("places %j", (title, expected) => {
    expect(place(title)).toBe(expected);
  });

  it.each([
    ["Welcome to Dead House", "Goosebumps #1"],
    ["Go Eat Worms!", "Goosebumps #21"],
    ["Give Yourself Goosebumps - Diary of a Mad Mummy", "Give Yourself Goosebumps #10"],
    ["Weekend at Poison Lake", "Give Yourself Goosebumps Special Edition #8"],
    ["Goosebumps - Bride of the Living Dummy", "Goosebumps Series 2000 #2"],
    ["Goosebumps HorrorLand: Revenge of the Living Dummy", undefined],
  ])("labels %j with its number in its own series", (title, label) => {
    expect(automaticBookSeries({ title, creator: "Robert Lawrence Stine" })?.numberLabel).toBe(label);
  });

  it("leaves out Stine's other books and other authors' books", () => {
    expect(place("Fear Street: The New Girl")).toBeUndefined();
    expect(place("Creature teacher", "Tom B. Stone")).toBeUndefined();
  });
});

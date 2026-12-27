import { describe, expect, it } from "vitest";
import { automaticBookSeries, bookOwnTitle } from "@/lib/book-series";

const place = (title: string, creator = "Robert Lawrence Stine") => automaticBookSeries({ title, creator })?.order;

describe("Goosebumps books", () => {
  it("go by number within each line, and the lines in the order they came out", () => {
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
      "Claws!",
      "Planet of the Lawn Gnomes",
      "The Haunter",
      "Goosebumps Most Wanted - A title not on the list",
      "Slappy Birthday to You",
      "A new one: Goosebumps SlappyWorld #20",
      "Goosebumps - A title not on the list",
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
    ["The Barking Ghost: Goosebumps #32", 32],
    ["The Barking Ghost - Goosebumps 32", 32],
    ["The Barking Ghost Goosebumps #32", 32],
    ["The Barking Ghost (Goosebumps, No. 32)", 32],
    ["A misspelled title (Goosebumps #32)", 32],
    ["Goosebumps #32", 32],
    ["The Haunted Mask 2", 36],
    ["Monster Blood 4", 62],
  ])("places %j", (title, expected) => {
    expect(place(title)).toBe(expected);
  });

  it.each([
    ["Welcome to Dead House", "Goosebumps #1"],
    ["Go Eat Worms!", "Goosebumps #21"],
    ["Give Yourself Goosebumps - Diary of a Mad Mummy", "Give Yourself Goosebumps #10"],
    ["Weekend at Poison Lake", "Give Yourself Goosebumps Special Edition #8"],
    ["Goosebumps - Bride of the Living Dummy", "Goosebumps Series 2000 #2"],
    ["Goosebumps HorrorLand: Revenge of the Living Dummy", "Goosebumps HorrorLand #1"],
    ["Zombie Halloween (Goosebumps Most Wanted: Special Edition #1)", "Goosebumps Most Wanted Special Edition #1"],
    ["A new one (Goosebumps SlappyWorld #20)", "Goosebumps SlappyWorld #20"],
    ["Trapped in Bat Wing Hall (Give Yourself Goosebumps #3)", "Give Yourself Goosebumps #3"],
    ["Another title (Classic Goosebumps #3)", undefined],
    ["Goosebumps - A title not on the list", undefined],
    ["The New Girl (Fear Street #1)", "Fear Street #1"],
  ])("labels %j with its number in its own series", (title, label) => {
    expect(automaticBookSeries({ title, creator: "Robert Lawrence Stine" })?.numberLabel).toBe(label);
  });

  it("leaves out Stine's other books and other authors' books", () => {
    expect(place("Fear Street: The New Girl")).toBeUndefined();
    expect(place("Creature teacher", "Tom B. Stone")).toBeUndefined();
  });

  it.each([
    ["The Barking Ghost: Goosebumps #32", "The Barking Ghost"],
    ["Goosebumps #32: The Barking Ghost", "The Barking Ghost"],
    ["Goosebumps - Ghost Camp", "Ghost Camp"],
    ["Give Yourself Goosebumps - Diary of a Mad Mummy", "Diary of a Mad Mummy"],
    ["Goosebumps Series 2000 - Creature Teacher", "Creature Teacher"],
    ["Goosebumps - A title not on the list", "Goosebumps - A title not on the list"],
    ["Goosebumps #32", "Goosebumps #32"],
    ["The Haunted Mask 2", "The Haunted Mask 2"],
  ])("shows %j as %j", (title, ownTitle) => {
    expect(bookOwnTitle({ title, creator: "Robert Lawrence Stine" })).toBe(ownTitle);
  });
});

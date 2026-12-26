import { describe, expect, it } from "vitest";
import { sortByTitle, titleSortKey } from "@/lib/title-order";

function sortedTitles(titles: string[]) {
  return sortByTitle(titles.map((title, index) => ({ id: `${index}`, title }))).map(({ title }) => title);
}

describe("titleSortKey", () => {
  it.each([
    ["The Amityville Horror", "Amityville Horror"],
    ["the blob", "blob"],
    ["The 'Burbs", "Burbs"],
    ["Theater Camp", "Theater Camp"],
    ["Them!", "Them!"],
    ["The", "The"],
    ["A Goofy Movie", "Goofy Movie"],
    ["An American Werewolf in London", "American Werewolf in London"],
    ["Anaconda", "Anaconda"],
    ["A.I. Artificial Intelligence", "A.I. Artificial Intelligence"],
    ["10 Cloverfield Lane", "10 Cloverfield Lane"],
    ["20,000 Leagues Under the Sea", "20000 Leagues Under the Sea"],
    ["The 1,000,000 Pound Note", "1000000 Pound Note"],
    ["Love, 1,2,3", "Love, 1,2,3"],
    ["50/50", "50/50"],
    ["???", "???"],
    ["", ""],
  ])("files %j as %j", (title, expected) => {
    expect(titleSortKey(title)).toBe(expected);
  });
});

describe("sortByTitle", () => {
  it("places titles as if a leading article weren't there", () => {
    const titles = ["The Thing", "Tenacious D", "The 'Burbs", "Aladdin", "The Amityville Horror", "Batman"];

    expect(sortedTitles(titles)).toEqual([
      "Aladdin",
      "The Amityville Horror",
      "Batman",
      "The 'Burbs",
      "Tenacious D",
      "The Thing",
    ]);
  });

  it("runs numbered titles from the lowest number to the highest, ahead of A", () => {
    const titles = [
      "Ace Ventura: Pet Detective",
      "20,000 Leagues Under the Sea",
      "10 Things I Hate About You",
      "3000 Miles",
      "50/50",
      "(500) Days of Summer",
      "8 Mile",
      "The 6th Day",
      "3 Ninjas",
    ];

    expect(sortedTitles(titles)).toEqual([
      "3 Ninjas",
      "The 6th Day",
      "8 Mile",
      "10 Things I Hate About You",
      "50/50",
      "(500) Days of Summer",
      "3000 Miles",
      "20,000 Leagues Under the Sea",
      "Ace Ventura: Pet Detective",
    ]);
  });

  it("compares numbers later in a title by value too", () => {
    expect(sortedTitles(["Persona 10", "Persona 5", "Persona"])).toEqual(["Persona", "Persona 5", "Persona 10"]);
  });

  it("orders entries with the same title by id, whatever order they arrive in", () => {
    const first = { id: "a", title: "The Fly" };
    const second = { id: "b", title: "The Fly" };

    expect(sortByTitle([second, first])).toEqual([first, second]);
  });
});

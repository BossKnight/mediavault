import { describe, expect, it } from "vitest";
import { rankCharacters } from "@/lib/comic-characters";
import { MAX_CHARACTERS } from "@/types/media";

describe("rankCharacters", () => {
  it("puts the characters of the most collected issues first", () => {
    const issues = [["Angela", "Spawn"], ["Spawn", "Wanda"], ["Spawn", "Wanda", "Wanda"]];

    expect(rankCharacters(["Batman", "Spawn"], [], issues)).toEqual(["Spawn", "Wanda", "Angela", "Batman"]);
  });

  it("puts those named in the title or plot before the rest, in the provider's order", () => {
    const names = ["Alfred", "The Joker", "Batman (Bruce Wayne)", "Robin"];

    expect(rankCharacters(names, ["Batman: The Killing Joke", null, "The Joker escapes. Robinson watches."])).toEqual([
      "The Joker",
      "Batman (Bruce Wayne)",
      "Alfred",
      "Robin",
    ]);
  });

  it("lists each name once, and copes with symbols and long lists", () => {
    const many = Array.from({ length: MAX_CHARACTERS + 5 }, (_, index) => `Extra ${index}`);

    expect(rankCharacters(["M.O.D.O.K. [2]", " ", "M.O.D.O.K. [2]"], ["x"])).toEqual(["M.O.D.O.K. [2]"]);
    expect(rankCharacters(many, [])).toHaveLength(MAX_CHARACTERS);
  });
});

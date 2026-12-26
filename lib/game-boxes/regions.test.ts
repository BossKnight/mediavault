import { expect, it } from "vitest";
import { boxRegions } from "@/lib/game-boxes/regions";

it("looks for the North American box first", () => {
  expect(boxRegions("SNES", "EarthBound")[0]).toBe("North America");
});

it.each([
  ["Famicom", "Mother", false],
  ["Super Famicom", "Mother 2", false],
  ["Game Boy", "Pocket Monsters Green", false],
  ["Wii", "Captain Rainbow", true],
])("looks for the Japanese box of a %s game, %s", (platform, title, isJapaneseRelease) => {
  expect(boxRegions(platform, title, isJapaneseRelease)).toEqual(["Japan"]);
});

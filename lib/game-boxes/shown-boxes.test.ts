import { expect, it } from "vitest";
import { shownBoxes } from "@/lib/game-boxes/shown-boxes";

const box = (platform: string, url: string, isChosen = false) => ({ platform, url, isChosen, width: 700, height: 1000 });

it("shows one box for each platform, in the order of the copies", () => {
  const stored = [box("PS4", "ps4"), box("PS5", "ps5"), box("Xbox", "sold since")];

  expect(shownBoxes(stored, ["PS5", "PS4", "PC"])).toEqual([
    { platform: "PS5", url: "ps5", shape: 0.7 },
    { platform: "PS4", url: "ps4", shape: 0.7 },
  ]);
});

it("prefers the user's choice to the automatic box", () => {
  expect(shownBoxes([box("PS2", "automatic"), box("PS2", "chosen", true)], ["PS2"])[0]?.url).toBe("chosen");
});

it("leaves out the shape of a box that isn't measured yet", () => {
  expect(shownBoxes([{ ...box("PS2", "new"), width: null, height: null }], ["PS2"])[0]?.shape).toBeNull();
});

import { describe, expect, it } from "vitest";
import { scoresOnPlatforms } from "@/lib/metacritic";

describe("scoresOnPlatforms", () => {
  const stored = [{ platform: "PS4", score: 97 }, { platform: "PC", score: 93 }];

  it.each([
    ["the platform owned", ["PlayStation 4"], [{ platform: "PS4", score: 97 }]],
    ["every platform owned", ["PC", "PS4"], stored],
    ["none for a version that was never scored", ["SNES"], []],
    ["none without a platform", [], []],
  ])("gives %s", (_case, platforms, scores) => {
    expect(scoresOnPlatforms(stored, platforms)).toEqual(scores);
  });

  it.each([null, "97", [{ platform: "PS4" }]])("has none when %j is stored", (value) => {
    expect(scoresOnPlatforms(value, ["PS4"])).toEqual([]);
  });
});

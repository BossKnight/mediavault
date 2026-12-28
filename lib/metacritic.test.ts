import { describe, expect, it } from "vitest";
import { shownScores } from "@/lib/metacritic";

describe("shownScores", () => {
  const byPlatform = [{ platform: "PS4", score: 97 }, { platform: "PC", score: 93 }];
  const scored = { metacriticScores: byPlatform, metacriticScore: 95 };

  it.each([
    ["the platform owned", ["PlayStation 4"], [{ platform: "PS4", score: 97 }]],
    ["every platform owned", ["PC", "PS4"], byPlatform],
    ["none for a version that was never scored", ["SNES"], []],
    ["none without a platform", [], []],
  ])("gives %s, and leaves out the overall one", (_case, platforms, metacriticScores) => {
    expect(shownScores(scored, platforms)).toEqual({ metacriticScores, overallMetacriticScore: null });
  });

  it.each([null, "97", [{ platform: "PS4" }], []])("gives the overall score when %j is stored by platform", (metacriticScores) => {
    const shown = shownScores({ metacriticScores, metacriticScore: 95 }, ["PS4"]);

    expect(shown).toEqual({ metacriticScores: [], overallMetacriticScore: 95 });
  });
});

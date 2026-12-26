import { describe, expect, it } from "vitest";
import { makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { readDetailFields, toDetailCorrections } from "@/features/catalog/detail-fields";

describe("the ESRB rating", () => {
  const game = makeEntry("GAME");
  const rated = { ...game, mediaItem: { ...game.mediaItem, esrbRating: "M" } };

  it.each([
    ["another rating is saved as the user's own", "T", "T"],
    ["the automatic rating keeps following it", "M", null],
    ["no rating keeps following it", "", null],
  ])("%s", (_case, esrbRating, saved) => {
    const fields = { ...readDetailFields(rated), esrbRating };

    expect(toDetailCorrections(fields, rated).ageRatingOverride).toBe(saved);
  });

  it("goes back to the automatic one after a correction", () => {
    const corrected = { ...rated, mediaItem: { ...rated.mediaItem, esrbRating: "T" }, automaticDetails: { esrbRating: "M" } };

    const fields = { ...readDetailFields(corrected), esrbRating: "M" };

    expect(toDetailCorrections(fields, corrected).ageRatingOverride).toBeNull();
  });
});

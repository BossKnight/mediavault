import { describe, expect, it } from "vitest";
import { copiesInputSchema } from "@/lib/copies-schema";
import { MAX_COPIES } from "@/types/media";

describe("copiesInputSchema", () => {
  it("tidies what's sent: short platform names, trimmed editions, sorted seasons, blanks as null", () => {
    expect(
      copiesInputSchema.parse([
        { format: " PlayStation 2 ", edition: "  Greatest Hits ", seasons: [5, 4, 4] },
        { format: "", edition: "   " },
      ]),
    ).toEqual([
      { format: "PS2", edition: "Greatest Hits", seasons: [4, 5], completeSeries: false },
      { format: null, edition: null, seasons: [], completeSeries: false },
    ]);
  });

  it("limits copies and edition length", () => {
    expect(copiesInputSchema.safeParse(Array(MAX_COPIES + 1).fill({ format: "DVD" })).success).toBe(false);
    expect(copiesInputSchema.safeParse([{ edition: "x".repeat(81) }]).success).toBe(false);
  });
});

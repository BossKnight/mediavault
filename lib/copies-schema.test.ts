import { describe, expect, it } from "vitest";
import { copiesInputSchema } from "@/lib/copies-schema";
import { MAX_COPIES } from "@/types/media";

const noPrinting = { publisher: null, pageCount: null, publicationDate: null };

describe("copiesInputSchema", () => {
  it("tidies what's sent: short platform names, trimmed editions, sorted seasons, blanks as null", () => {
    expect(
      copiesInputSchema.parse([
        { format: " PlayStation 2 ", edition: "  Greatest Hits ", seasons: [5, 4, 4] },
        { format: "", edition: "   " },
      ]),
    ).toEqual([
      { format: "PS2", edition: "Greatest Hits", seasons: [4, 5], completeSeries: false, ...noPrinting, barcode: null },
      { format: null, edition: null, seasons: [], completeSeries: false, ...noPrinting, barcode: null },
    ]);
  });

  it("spells a barcode the way scans do", () => {
    const [copy] = copiesInputSchema.parse([{ barcode: "0-043396-530218" }]);

    expect(copy?.barcode).toBe("043396530218");
  });

  it("limits copies and edition length", () => {
    expect(copiesInputSchema.safeParse(Array(MAX_COPIES + 1).fill({ format: "DVD" })).success).toBe(false);
    expect(copiesInputSchema.safeParse([{ edition: "x".repeat(81) }]).success).toBe(false);
  });
});

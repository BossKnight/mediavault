import { describe, expect, it } from "vitest";
import { copiesInputSchema } from "@/lib/copies-schema";
import { MAX_COPIES, MAX_VARIANT_NAME_LENGTH } from "@/types/media";

const blank = { publisher: null, pageCount: null, publicationDate: null, variantName: null, variantCoverUrl: null, variantLetter: null };

describe("copiesInputSchema", () => {
  it("tidies what's sent: short platform names, trimmed editions, sorted seasons, blanks as null", () => {
    expect(
      copiesInputSchema.parse([
        { format: " PlayStation 2 ", edition: "  Greatest Hits ", seasons: [5, 4, 4] },
        { format: "", edition: "   " },
      ]),
    ).toEqual([
      { format: "PS2", edition: "Greatest Hits", seasons: [4, 5], completeSeries: false, ...blank, barcode: null },
      { format: null, edition: null, seasons: [], completeSeries: false, ...blank, barcode: null },
    ]);
  });

  it("spells a barcode the way scans do", () => {
    const [copy] = copiesInputSchema.parse([{ barcode: "0-043396-530218" }]);

    expect(copy?.barcode).toBe("043396530218");
  });

  it("takes a variant cover from VerseDB only", () => {
    const variant = { variantName: " Cover B ", variantCoverUrl: "https://media.versedb.com/b.webp" };

    expect(copiesInputSchema.parse([variant])[0]).toMatchObject({ ...variant, variantName: "Cover B" });
    expect(copiesInputSchema.safeParse([{ ...variant, variantCoverUrl: "https://example.com/b.webp" }]).success).toBe(false);
    expect(copiesInputSchema.safeParse([{ variantName: "x".repeat(MAX_VARIANT_NAME_LENGTH + 1) }]).success).toBe(false);
  });

  it("limits copies and edition length", () => {
    expect(copiesInputSchema.safeParse(Array(MAX_COPIES + 1).fill({ format: "DVD" })).success).toBe(false);
    expect(copiesInputSchema.safeParse([{ edition: "x".repeat(81) }]).success).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { toScanItem } from "@/features/scan/scan-item";
import type { UnifiedSearchResult } from "@/types/media";

const CODE = "75960608603000841";
const avengers: UnifiedSearchResult = {
  source: "VERSEDB",
  externalId: "234219",
  mediaType: "COMIC",
  title: "Avengers #8",
  releaseDate: "2017-06-07",
  coverUrl: null,
  overview: null,
  genres: [],
  creator: null,
  variant: { name: "Cover B", coverUrl: "https://media.versedb.com/b.webp" },
};
const scanOf = (results: UnifiedSearchResult[]) =>
  toScanItem({ id: "scan-1", code: CODE, mediaType: "COMIC", format: null, productName: null, results, owned: [] });

describe("toScanItem", () => {
  it("records the variant cover a comic's barcode names", () => {
    const { row, status } = scanOf([avengers]);

    expect(status).toBe("ready");
    expect(row.copies).toMatchObject([{ barcode: CODE, variantName: "Cover B", variantCoverUrl: avengers.variant?.coverUrl }]);
  });

  it("records none when several titles share the barcode", () => {
    const { row } = scanOf([avengers, { ...avengers, externalId: "2" }]);

    expect(row.copies[0]).not.toHaveProperty("variantName");
  });
});

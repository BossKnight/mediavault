import { describe, expect, it } from "vitest";
import { chooseTitle, needsVolume, toScanItem } from "@/features/scan/scan-item";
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

describe("a scanned manga", () => {
  const initialD: UnifiedSearchResult = { ...avengers, mediaType: "MANGA", title: "Initial D", variant: undefined };
  const mangaScan = (result: UnifiedSearchResult) =>
    toScanItem({ id: "scan-1", code: "9781931514989", mediaType: "MANGA", format: null, productName: null, results: [result], owned: [] });

  it("is ready when its volume is known", () => {
    const item = mangaScan({ ...initialD, volumeNumber: 1 });

    expect(item.status).toBe("ready");
    expect(needsVolume(item)).toBe(false);
  });

  it("waits for a volume when only its series is known, even after another title is picked", () => {
    const item = mangaScan(initialD);

    expect(item.status).toBe("check");
    expect(needsVolume(chooseTitle(item, { ...initialD, externalId: "2" }))).toBe(true);
    expect(chooseTitle(item, initialD, [1])).toMatchObject({ status: "ready", row: { copies: [{ volumes: [1] }] } });
  });
});

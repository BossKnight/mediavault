import { describe, expect, it } from "vitest";
import { cleanCopies, type CopyFields } from "@/lib/copies";
import { placeScannedCopies } from "@/lib/scanned-copies";

const CODE = "043396530218";
const OTHER_CODE = "085391163428";
const copy = (fields: Partial<CopyFields> = {}): CopyFields => ({
  format: null,
  edition: null,
  seasons: [],
  completeSeries: false,
  ...fields,
});

describe("placeScannedCopies", () => {
  it("records the variant cover a scan names on a copy without one, and keeps a recorded one", () => {
    const variant = { variantName: "Cover B", variantCoverUrl: "https://media.versedb.com/b.webp" };
    const typed = copy({ variantName: "cover b" });

    expect(placeScannedCopies([copy()], [copy({ ...variant, barcode: CODE })])).toEqual([copy({ ...variant, barcode: CODE })]);
    expect(placeScannedCopies([typed], [copy({ ...variant, barcode: CODE })])).toMatchObject([
      { variantName: "cover b", barcode: CODE },
    ]);
  });

  it.each([
    ["the same format, whatever its edition", copy({ format: "DVD", edition: "Box set" }), copy({ format: "DVD" })],
    ["no format recorded", copy({ edition: "Box set" }), copy({ format: "DVD" })],
    ["a format the scan doesn't know", copy({ format: "DVD" }), copy()],
  ])("fills in the barcode of a copy with %s", (_case, owned, scanned) => {
    const copies = placeScannedCopies([owned], [{ ...scanned, barcode: CODE }]);

    expect(copies).toEqual([{ ...owned, format: "DVD", barcode: CODE }]);
  });

  it.each([
    ["season", { seasons: [2] }],
    ["complete series", { completeSeries: true }],
    ["edition", { edition: "Steelbook" }],
  ])("keeps the scan's %s when the matching copy doesn't say", (_case, details) => {
    const owned = copy({ format: "DVD" });

    const copies = placeScannedCopies([owned], [copy({ format: "DVD", ...details, barcode: CODE })]);

    expect(copies).toEqual([copy({ format: "DVD", ...details, barcode: CODE })]);
  });

  it("keeps the seasons and edition the user recorded", () => {
    const owned = copy({ format: "DVD", edition: "Box set", completeSeries: true });

    const copies = placeScannedCopies([owned], [copy({ format: "DVD", edition: "Steelbook", barcode: CODE })]);

    expect(copies).toEqual([{ ...owned, barcode: CODE }]);
  });

  it("keeps both seasons when two sets are scanned onto one copy without a season", () => {
    const scanned = [
      copy({ format: "DVD", seasons: [1], barcode: CODE }),
      copy({ format: "DVD", seasons: [2], barcode: OTHER_CODE }),
    ];

    expect(placeScannedCopies([copy({ format: "DVD" })], scanned)).toEqual(scanned);
  });

  it.each([
    ["another format", copy({ format: "DVD" }), copy({ format: "Blu-Ray" })],
    ["another barcode", copy({ format: "DVD", barcode: OTHER_CODE }), copy({ format: "DVD" })],
    ["another variant cover", copy({ variantName: "Cover B" }), copy({ variantName: "Cover C" })],
    ["another season", copy({ format: "DVD", seasons: [1] }), copy({ format: "DVD", seasons: [2] })],
  ])("adds a copy next to one with %s", (_case, owned, scanned) => {
    const added = { ...scanned, barcode: CODE };

    expect(placeScannedCopies([owned], [added])).toEqual([owned, added]);
  });

  it("prefers the copy whose format is the scanned one", () => {
    const owned = [copy({ edition: "Unknown" }), copy({ format: "DVD" })];

    const copies = placeScannedCopies(owned, [copy({ format: "DVD", barcode: CODE })]);

    expect(copies).toEqual([owned[0], { ...owned[1], barcode: CODE }]);
  });

  it("changes nothing when the barcode is known, or could be any of several copies", () => {
    const known = [copy({ format: "DVD", barcode: CODE })];
    const several = [copy({ format: "DVD" }), copy({ format: "Blu-Ray" })];

    expect(placeScannedCopies(known, [copy({ format: "Blu-Ray", barcode: CODE })])).toEqual(known);
    expect(placeScannedCopies(several, [copy({ barcode: CODE })])).toEqual(several);
  });

  it("records both discs of a combo pack, which share a barcode", () => {
    const owned = [copy({ format: "Blu-Ray" })];

    const copies = placeScannedCopies(owned, [
      copy({ format: "Blu-Ray", barcode: CODE }),
      copy({ format: "DVD", barcode: CODE }),
    ]);

    expect(copies.map(({ format, barcode }) => [format, barcode])).toEqual([["Blu-Ray", CODE], ["DVD", CODE]]);
  });
});

describe("cleanCopies with a barcode", () => {
  it("keeps a copy known only by its barcode", () => {
    expect(cleanCopies([copy({ barcode: CODE })], "MOVIE")).toEqual([copy({ barcode: CODE })]);
  });

  it("drops barcodes that don't tell one copy from another", () => {
    const barcodeOn = (code: string, mediaType: "COMIC" | "MANGA") =>
      cleanCopies([copy({ format: "Paperback", barcode: code })], mediaType)[0]?.barcode;

    expect(barcodeOn("759606089369", "COMIC")).toBeUndefined();
    expect(barcodeOn("75960608936900111", "COMIC")).toBe("75960608936900111");
    expect(barcodeOn("9781421502410", "MANGA")).toBeUndefined();
  });
});

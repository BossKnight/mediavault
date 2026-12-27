import { describe, expect, it } from "vitest";
import { cleanCopies, mergeVolumes, type CopyFields } from "@/lib/copies";
import { ownedVolumes } from "@/lib/volumes";

const volumes = (list: number[], fields: Partial<CopyFields> = {}): CopyFields => ({
  format: null,
  edition: null,
  seasons: [],
  completeSeries: false,
  volumes: list,
  ...fields,
});

describe("mergeVolumes", () => {
  it("makes one copy of a series scanned a volume at a time", () => {
    const scans = Array.from({ length: 72 }, (_, index) => volumes([index + 1], { format: "Paperback" }));

    const merged = mergeVolumes([], scans);

    expect(merged).toHaveLength(1);
    expect(ownedVolumes(merged)).toHaveLength(72);
  });

  it("adds to the copy with the same format, whatever its case", () => {
    expect(mergeVolumes([volumes([1], { format: "Paperback" })], [volumes([2], { format: "paperback" })])).toEqual([
      volumes([1, 2], { format: "Paperback" }),
    ]);
  });

  it("keeps formats apart", () => {
    const existing = [volumes([1], { format: "Paperback" })];
    expect(mergeVolumes(existing, [volumes([1], { format: "Hardcover" })])).toHaveLength(2);
    expect(existing).toEqual([volumes([1], { format: "Paperback" })]);
  });

  it("puts a volume without a format in the first copy, unless another copy holds it", () => {
    const existing = [volumes([1], { format: "Paperback" }), volumes([9], { format: "Hardcover" })];

    expect(mergeVolumes(existing, [volumes([2, 9])])).toEqual([volumes([1, 2], { format: "Paperback" }), existing[1]]);
  });
});

describe("cleanCopies for manga", () => {
  it("keeps a copy with only volumes, sorted, and drops a blank one", () => {
    expect(cleanCopies([volumes([3, 0, 3]), volumes([])], "MANGA")).toMatchObject([volumes([0, 3])]);
  });

  it("drops volumes from other types", () => {
    expect(cleanCopies([volumes([1])], "BOOK")).toEqual([]);
  });
});

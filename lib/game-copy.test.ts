import { describe, expect, it } from "vitest";
import { describeGameCopy, withCompleteness, withContents } from "@/lib/game-copy";

const loose = { completeness: "LOOSE", hasBox: false, hasManual: false } as const;
const complete = { completeness: "CIB", hasBox: true, hasManual: true } as const;

describe("withCompleteness", () => {
  it("ticks the box and manual to match", () => {
    expect(withCompleteness(loose, "CIB")).toEqual(complete);
    expect(withCompleteness(complete, "LOOSE")).toEqual(loose);
    expect(withCompleteness(complete, null)).toEqual({ ...complete, completeness: null });
  });
});

describe("withContents", () => {
  it("makes a copy with both complete, and keeps a new one new", () => {
    expect(withContents({ ...loose, hasManual: true }, { hasBox: true })).toEqual(complete);
    expect(withContents({ ...complete, completeness: "NEW" }, { hasBox: true }).completeness).toBe("NEW");
  });

  it("drops a completeness that no longer fits", () => {
    expect(withContents(complete, { hasManual: false })).toEqual({ completeness: null, hasBox: true, hasManual: false });
    expect(withContents(loose, { hasBox: true })).toEqual({ completeness: null, hasBox: true, hasManual: false });
  });
});

describe("describeGameCopy", () => {
  it("names only what's recorded", () => {
    expect(describeGameCopy({ ...complete, region: "Japan" })).toBe("Complete in box · Japan");
    expect(describeGameCopy({ completeness: null, hasBox: true, hasManual: false, region: null })).toBe("Has box");
    expect(describeGameCopy({})).toBe("");
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearRecentBarcodes, loadRecentBarcodes, saveRecentBarcode } from "@/lib/recent-barcodes";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("recent barcodes", () => {
  it("are kept newest first until cleared", () => {
    saveRecentBarcode(saveRecentBarcode([], "111"), "222");
    expect(loadRecentBarcodes()).toEqual(["222", "111"]);

    clearRecentBarcodes();

    expect(loadRecentBarcodes()).toEqual([]);
  });

  it("are empty when storage is blocked or holds something else", () => {
    localStorage.setItem("mediavault-recent-barcodes", "{");
    expect(loadRecentBarcodes()).toEqual([]);

    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(saveRecentBarcode([], "111")).toEqual(["111"]);
  });
});

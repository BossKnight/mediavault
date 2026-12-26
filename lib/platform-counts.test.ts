import { describe, expect, it } from "vitest";
import { countPlatforms, isOnPlatform } from "@/lib/platform-counts";

const entries = (...platforms: string[][]) => platforms.map((names, index) => ({ id: String(index), platforms: names }));

describe("countPlatforms", () => {
  it("counts a game on each of its platforms, from A to Z", () => {
    expect(countPlatforms(entries(["Switch", "PS5"], ["PS5"]), "GAME")).toEqual([
      { platform: "PS5", count: 2 },
      { platform: "Switch", count: 1 },
    ]);
  });

  it("always lists the disc formats, VHS included, before any other", () => {
    expect(countPlatforms(entries(["LaserDisc"], ["dvd"]), "MOVIE")).toEqual([
      { platform: "VHS", count: 0 },
      { platform: "DVD", count: 1 },
      { platform: "Blu-Ray", count: 0 },
      { platform: "4K UHD", count: 0 },
      { platform: "LaserDisc", count: 1 },
    ]);
  });
});

describe("countPlatforms for books", () => {
  it("always lists both kinds, and Not set only when a book needs it", () => {
    expect(countPlatforms([], "BOOK")).toEqual([
      { platform: "Fiction", count: 0 },
      { platform: "Non-fiction", count: 0 },
    ]);
    expect(countPlatforms(entries(["Not set"], ["Fiction"]), "BOOK")).toEqual([
      { platform: "Fiction", count: 1 },
      { platform: "Non-fiction", count: 0 },
      { platform: "Not set", count: 1 },
    ]);
  });
});

describe("isOnPlatform", () => {
  it("ignores case", () => {
    expect(isOnPlatform({ platforms: ["atari lynx"] }, "Atari Lynx")).toBe(true);
    expect(isOnPlatform({ platforms: [] }, "Atari Lynx")).toBe(false);
  });
});

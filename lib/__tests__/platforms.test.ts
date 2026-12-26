import { describe, expect, it } from "vitest";
import {
  canonicalPlatform,
  normalizePlatforms,
  storedPlatforms,
  summarizePlatforms,
  withJapanesePlatforms,
} from "@/lib/platforms";
import { BOOK_FORMATS, PHYSICAL_FORMATS, platformName } from "@/types/media";

describe("normalizePlatforms", () => {
  it("trims, drops blanks and drops repeats regardless of case", () => {
    expect(normalizePlatforms([" PS2 ", "", "Xbox", "ps2", "  "])).toEqual(["PS2", "Xbox"]);
  });

  it("keeps the order things were added in", () => {
    expect(normalizePlatforms(["Blu-Ray", "DVD"])).toEqual(["Blu-Ray", "DVD"]);
  });
});

describe("storedPlatforms", () => {
  it("prefers the list", () => {
    expect(storedPlatforms({ platforms: ["PS2", "Xbox"], platform: "PS2" })).toEqual(["PS2", "Xbox"]);
  });

  it("reads a legacy single value as a one-item list", () => {
    expect(storedPlatforms({ platforms: [], platform: "DVD" })).toEqual(["DVD"]);
  });

  it("is empty when nothing is set", () => {
    expect(storedPlatforms({ platforms: [], platform: null })).toEqual([]);
  });
});

describe("canonicalPlatform", () => {
  it("maps RAWG's and common spellings of game platforms to short names", () => {
    expect(canonicalPlatform("PlayStation 2")).toBe("PS2");
    expect(canonicalPlatform(" nintendo switch ")).toBe("Switch");
    expect(canonicalPlatform("Xbox Series S/X")).toBe("Xbox Series X|S");
    expect(canonicalPlatform("macOS")).toBe("Mac");
  });

  it("keeps the Famicom consoles apart from the NES and SNES", () => {
    expect(canonicalPlatform("Family Computer")).toBe("Famicom");
    expect(canonicalPlatform("nintendo super famicom")).toBe("Super Famicom");
    expect(canonicalPlatform("Super Nintendo")).toBe("SNES");
  });

  it("passes other names and formats through, trimmed", () => {
    expect(canonicalPlatform(" Atari 2600 ")).toBe("Atari 2600");
    for (const format of [...PHYSICAL_FORMATS, ...BOOK_FORMATS]) {
      expect(canonicalPlatform(format)).toBe(format);
    }
  });
});

describe("normalizePlatforms with game platform names", () => {
  it("merges spellings of one platform, keeping the first position", () => {
    expect(normalizePlatforms(["PlayStation 2", "PC", "ps2", "Nintendo Switch"])).toEqual([
      "PS2",
      "PC",
      "Switch",
    ]);
  });
});

describe("platformName", () => {
  it("shows a stored short name in full, and leaves other names alone", () => {
    expect(platformName("PS1")).toBe("PlayStation");
    expect(platformName("Super Famicom")).toBe("Super Famicom");
    expect(platformName("Blu-Ray")).toBe("Blu-Ray");
  });

  it.each(["PS5", "PS1", "PS Vita", "Switch 2", "Switch", "N64", "3DS", "DS", "GBA", "GBC", "Genesis", "Saturn"])(
    "saves %s when its full name is typed",
    (stored) => {
      expect(platformName(stored)).not.toBe(stored);
      expect(canonicalPlatform(platformName(stored))).toBe(stored);
    },
  );
});

describe("withJapanesePlatforms", () => {
  it("adds Famicom after NES and Super Famicom after SNES", () => {
    expect(withJapanesePlatforms(["NES", "GBA", "super nintendo"])).toEqual([
      "NES",
      "Famicom",
      "GBA",
      "SNES",
      "Super Famicom",
    ]);
  });

  it("leaves other lists alone and never repeats a platform", () => {
    expect(withJapanesePlatforms(["PS5"])).toEqual(["PS5"]);
    expect(withJapanesePlatforms(["NES", "Famicom"])).toEqual(["NES", "Famicom"]);
    expect(withJapanesePlatforms([])).toEqual([]);
  });
});

describe("summarizePlatforms", () => {
  it("lists up to three platforms and counts the rest", () => {
    expect(summarizePlatforms(["GameCube"])).toBe("GameCube");
    expect(summarizePlatforms(["PS5", "PS4", "Xbox One"])).toBe("PlayStation 5, PlayStation 4, Xbox One");
    expect(summarizePlatforms(["PS5", "PS4", "Xbox One", "PC", "Switch"])).toBe("PlayStation 5, PlayStation 4, Xbox One +2");
  });

  it("is empty when there are none", () => {
    expect(summarizePlatforms(undefined)).toBe("");
    expect(summarizePlatforms([])).toBe("");
  });
});

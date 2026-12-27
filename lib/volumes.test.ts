import { describe, expect, it } from "vitest";
import { describeVolumes, MAX_VOLUME, parseTrailingNumber, parseVolumeList, parseVolumeTitle, volumeChoices, volumesBetween } from "@/lib/volumes";

describe("volumeChoices", () => {
  it("offers the released volumes, starting at 0 when the series does", () => {
    expect(volumeChoices([0, 1, 2], 0, []).choices).toEqual([0, 1, 2]);
  });

  it("offers a first few when the volumes aren't known", () => {
    expect(volumeChoices(null, 0, []).choices).toHaveLength(10);
    expect(volumeChoices([], 0, []).choices).toHaveLength(10);
  });

  it("goes past the last release, and keeps chosen volumes on offer", () => {
    expect(volumeChoices([1, 2], 2, [30]).choices).toEqual([1, 2, 3, 4, 30]);
  });

  it("stops at the highest volume a copy can hold", () => {
    expect(volumeChoices([MAX_VOLUME], 10, [])).toEqual({ choices: [MAX_VOLUME], hasMore: false });
  });
});

describe("volumesBetween", () => {
  it("works in either direction and skips volumes that aren't offered", () => {
    expect(volumesBetween([1, 2, 4, 5], 5, 2)).toEqual([2, 4, 5]);
  });
});

describe("describeVolumes", () => {
  it.each([
    [[], ""],
    [undefined, ""],
    [[0], "Volume 0"],
    [[1, 2, 3, 6], "Volumes 1–3, 6"],
  ])("describes %j as %j", (volumes, expected) => {
    expect(describeVolumes(volumes)).toBe(expected);
  });
});

describe("parseVolumeList", () => {
  it.each([
    ["", []],
    ["3", [3]],
    ["1-3, 7", [1, 2, 3, 7]],
    ["0 – 2; 2", [0, 1, 2]],
    ["98-101", [98, 99, 100, 101]],
    ["all", null],
    ["9-1", null],
    ["1.5", null],
    ["1000", null],
  ])("reads %j as %j", (input, expected) => {
    expect(parseVolumeList(input)).toEqual(expected);
  });
});

describe("parseVolumeTitle", () => {
  it.each([
    ["Naruto, Vol. 12", { series: "Naruto", volume: 12 }],
    ["Delicious in Dungeon, Vol. 2", { series: "Delicious in Dungeon", volume: 2 }],
    ["Berserk Volume 7: The Hawk", { series: "Berserk", volume: 7 }],
    ["One Piece (Vol 101)", { series: "One Piece", volume: 101 }],
    ["20th Century Boys", null],
    ["Revolver", null],
  ])("splits %j", (title, expected) => {
    expect(parseVolumeTitle(title)).toEqual(expected);
  });
});

describe("parseTrailingNumber", () => {
  it.each([
    ["Gushing Over Magical Girls 1", { series: "Gushing Over Magical Girls", volume: 1 }],
    ["Love Hina, 6", { series: "Love Hina", volume: 6 }],
    ["20th Century Boys", null],
    ["1984", null],
    ["Akira 1988", null],
    ["Initial D", null],
  ])("splits %j", (title, expected) => {
    expect(parseTrailingNumber(title)).toEqual(expected);
  });
});

import { describe, expect, it } from "vitest";
import { moveBox, moveCorner, startingBox } from "@/lib/crop-box";

const box = { left: 0.2, top: 0.2, right: 0.6, bottom: 0.8 };

describe("startingBox", () => {
  it.each([
    ["a wide picture", 4000, 3000],
    ["a tall picture", 3000, 4000],
    ["a very tall picture", 1000, 2500],
  ])("is centered in the cover's shape for %s", (_name, width, height) => {
    const start = startingBox(width, height, 2 / 3);

    expect(((start.right - start.left) * width) / ((start.bottom - start.top) * height)).toBeCloseTo(2 / 3);
    expect(start.left).toBeCloseTo(1 - start.right);
    expect(start.top).toBeCloseTo(1 - start.bottom);
  });

  it("stays large enough to handle in an extreme panorama", () => {
    const start = startingBox(10000, 500, 2 / 3);

    expect(start.right - start.left).toBeCloseTo(0.2);
  });
});

describe("moveBox", () => {
  it("keeps its size and stops at the edges", () => {
    const moved = moveBox(box, -1, 1);

    expect(moved.left).toBeCloseTo(0);
    expect(moved.right).toBeCloseTo(0.4);
    expect(moved.top).toBeCloseTo(0.4);
    expect(moved.bottom).toBeCloseTo(1);
  });
});

describe("moveCorner", () => {
  it("leaves the opposite corner in place", () => {
    expect(moveCorner(box, "bottom-right", 0.1, 0.1)).toEqual({ left: 0.2, top: 0.2, right: 0.7, bottom: 0.9 });
  });

  it("stops at the edges and before the box gets too small", () => {
    expect(moveCorner(box, "top-left", -1, -1)).toMatchObject({ left: 0, top: 0 });

    const smallest = moveCorner(box, "top-left", 1, 1);
    expect(smallest.left).toBeCloseTo(0.4);
    expect(smallest.top).toBeCloseTo(0.6);
  });
});
